type CapacitorWindow = Window & { Capacitor?: { isNativePlatform(): boolean } };

export function isNativePlatform(): boolean {
  return Boolean((window as CapacitorWindow).Capacitor?.isNativePlatform());
}
