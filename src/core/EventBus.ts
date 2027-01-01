export class EventBus<Events extends object> {
 private readonly listeners = new Map<keyof Events, Set<(value: never) => void>>();
 on<K extends keyof Events>(type: K, callback: (value: Events[K]) => void): () => void {
  let set = this.listeners.get(type); if (!set) { set = new Set(); this.listeners.set(type, set); }
  const listener = callback as (value: never) => void; set.add(listener);
  return () => { set.delete(listener); };
 }
 emit<K extends keyof Events>(type: K, value: Events[K]): void { this.listeners.get(type)?.forEach(listener => listener(value as never)); }
 clear(): void { this.listeners.clear(); }
}
