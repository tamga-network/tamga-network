/**
 * Örnek sitenin (deneme vitrini) bellekteki oturum ve passkey isteği depoları. Taşma koruması başka kullanıcının canlı kaydını
 * ATMAZ: süresi dolanlar süpürülür; oturumda hesap başına üst sınır vardır (hesabın kendi en eski oturumu düşer); depo yine de
 * canlı kayıtlarla doluysa yeni kayıt açılmaz (çağıran 503 döner).
 */

/** Bir hesabın aynı anda açık tutabileceği oturum (birkaç cihaz / tarayıcı); aşınca hesabın en eski oturumu kapanır. */
export const MAX_SESSIONS_PER_ACCOUNT = 5;

export class SiteSessionStore {
  private sessions = new Map<string, { key: string; exp: number }>();
  constructor(
    private max: number,
    private ttlMs: number,
    private clock = () => Date.now(),
    private perAccount = MAX_SESSIONS_PER_ACCOUNT,
  ) {}

  /** Oturum açar; depo canlı oturumlarla doluysa `false` (başkasının oturumu atılmaz). */
  open(sid: string, key: string): boolean {
    const now = this.clock();
    const mine = [...this.sessions].filter(([, v]) => v.key === key && v.exp > now).map(([k]) => k);
    for (const old of mine.slice(0, Math.max(0, mine.length - this.perAccount + 1))) this.sessions.delete(old);
    if (this.sessions.size >= this.max) for (const [k, v] of this.sessions) if (v.exp <= now) this.sessions.delete(k);
    if (this.sessions.size >= this.max) return false;
    this.sessions.set(sid, { key, exp: now + this.ttlMs });
    return true;
  }
  get(sid: string) {
    return this.sessions.get(sid);
  }
  delete(sid: string) {
    this.sessions.delete(sid);
  }
}

/** Passkey isteği (challenge) deposu: dolunca süresi dolanlar süpürülür; hâlâ doluysa yeni istek reddedilir (`false`). */
export class ChallengeStore<T extends { exp: number }> {
  private m = new Map<string, T>();
  constructor(
    private max: number,
    private clock = () => Date.now(),
  ) {}
  put(id: string, c: T): boolean {
    if (this.m.size >= this.max && !this.m.has(id)) {
      const now = this.clock();
      for (const [k, v] of this.m) if (v.exp <= now) this.m.delete(k);
      if (this.m.size >= this.max) return false;
    }
    this.m.set(id, c);
    return true;
  }
  /** Tek kullanım: alır ve siler; süresi dolmuşsa `undefined`. */
  take(id: string): T | undefined {
    const c = this.m.get(id);
    this.m.delete(id);
    return c && c.exp > this.clock() ? c : undefined;
  }
}
