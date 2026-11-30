export function supabaseHeaders(env: {
  supabaseAnonKey: string;
}): Record<string, string> {
  return {
    apikey: env.supabaseAnonKey,
    Authorization: `Bearer ${env.supabaseAnonKey}`,
  };
}