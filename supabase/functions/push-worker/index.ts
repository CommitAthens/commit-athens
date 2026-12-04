import { createClient } from "npm:@supabase/supabase-js@2";

type Claim = { delivery_id: number; attempt: number };
type Payload = { token: string; meeting_id: string; place: string; first_name: string | null; sequence: number };
type Receipt = { delivery_id: number; expo_ticket: string };
type ExpoItem = { status: "ok" | "error"; id?: string; details?: { error?: string } };

const reminders = [
  "Το «σε 5 λεπτά είμαι εκεί» μόλις ανανεώθηκε 😅",
  "Κρατάμε ακόμα τη θέση σου. Το ίδιο κι ο σερβιτόρος. 👀",
  "Να παραγγείλουμε ή είσαι όντως στη γωνία; 🍟",
  "Η παρέα ακόμα σε περιμένει. Στείλε ένα σήμα ζωής. 🛸",
];
const workerSecret = Deno.env.get("PUSH_WORKER_SECRET") ?? "";
const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.code}`);
  return data as T;
}

async function expo(path: string, body: unknown) {
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (expoAccessToken) headers.Authorization = `Bearer ${expoAccessToken}`;
  return await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
}

async function send(claims: Claim[]) {
  const payloads = await Promise.all(claims.map(async (claim) => ({
    claim,
    payload: (await rpc<Payload[]>("push_payload", { p_id: claim.delivery_id, p_attempt: claim.attempt }))[0],
  })));
  const eligible = payloads.filter((item) => item.payload);
  const skipped = payloads.filter((item) => !item.payload);
  const finish = (claim: Claim, result: string, ticket?: string) =>
    rpc("finish_push", { p_id: claim.delivery_id, p_attempt: claim.attempt, p_result: result, p_ticket: ticket ?? null });

  if (eligible.length) {
    const messages = eligible.map(({ payload }) => ({
      to: payload.token,
      title: payload.sequence === 0 ? "Κάποιος έφτασε! 📍" : "Πού είσαι ρε;",
      body: payload.sequence === 0
        ? `${payload.first_name} έφτασε στο σημείο «${payload.place}». Πού είστε ρε;`
        : reminders[(payload.sequence - 1) % reminders.length],
      data: { meetingId: payload.meeting_id },
      channelId: "meetings",
      sound: "default",
      ttl: 60,
    }));
    let response: Response | undefined;
    let tickets: ExpoItem[] | undefined;
    try {
      response = await expo("send", messages);
      if (response.ok) tickets = (await response.json()).data;
    } catch { /* The lease and retry policy handle transport errors. */ }
    await Promise.all(eligible.map(({ claim }, index) => {
      const ticket = tickets?.[index];
      if (ticket?.status === "ok") return finish(claim, "sent", ticket.id);
      if (ticket?.details?.error === "DeviceNotRegistered") return finish(claim, "unregistered");
      if (ticket?.details?.error === "MessageRateExceeded" || !response || response.status >= 500 ||
          response.status === 429 || (response.ok && !ticket)) return finish(claim, "retry");
      return finish(claim, "failed");
    }));
  }
  await Promise.all(skipped.map(({ claim }) => finish(claim, "skip")));
}

async function receipts() {
  const claims = await rpc<Receipt[]>("claim_receipts");
  if (!claims.length) return;
  const response = await expo("getReceipts", { ids: claims.map((item) => item.expo_ticket) });
  if (!response.ok) return;
  const { data }: { data: Record<string, ExpoItem> } = await response.json();
  await Promise.all(claims.map(({ delivery_id, expo_ticket }) => {
    const receipt = data?.[expo_ticket];
    if (!receipt) return;
    if (receipt.status === "error") console.warn("Expo push receipt:", receipt.details?.error ?? "unknown");
    return rpc("finish_receipt", { p_id: delivery_id, p_unregistered: receipt.details?.error === "DeviceNotRegistered" });
  }));
}

Deno.serve(async (request) => {
  if (request.method !== "POST" || !workerSecret || request.headers.get("x-worker-secret") !== workerSecret) {
    return new Response(null, { status: 401 });
  }
  try {
    await rpc("prepare_reminders");
    const claims = await rpc<Claim[]>("claim_pushes", { p_limit: 100 });
    await Promise.all([send(claims), receipts()]);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Push worker failed");
    return new Response(null, { status: 502 });
  }
});
