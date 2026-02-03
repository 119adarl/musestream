/**
 * Simple ping endpoint for connectivity checks
 */

export async function HEAD() {
  return new Response(null, { status: 200 });
}

export async function GET() {
  return new Response(JSON.stringify({ ok: true, timestamp: Date.now() }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
