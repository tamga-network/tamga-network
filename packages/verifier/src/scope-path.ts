/**
 * ADR-0110 (IU4, IU6): kullanımın yolu isteğin yoluyla aynı mı — AP6 (politika kapsamı), kayıt sertifikası seçimi ve E3 aynı
 * süzgeci kullanır. `viaIntermediary`: sunumu açan aracının `dns_name`'i; verilmezse istek aracısızdır ve yalnız
 * `via_intermediary` taşımayan kullanımlar sayılır (kapalı güvenli: aracılı kullanımın alanları sayılmaz). Verilirse yalnız o
 * aracıya bağlı kullanımlar sayılır. Kökteki `uses_intermediaries` kullanıma miras kalmaz (IU1).
 */
export function scopeOnPath(scope: { via_intermediary?: string }, viaIntermediary: string | undefined): boolean {
  return (scope.via_intermediary ?? undefined) === (viaIntermediary ?? undefined);
}
