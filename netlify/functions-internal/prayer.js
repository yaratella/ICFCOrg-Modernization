export async function handler(event) {
  const { from_date, to_date } = event.queryStringParameters || {};
  const url = `https://masjidal.com{from_date}&to_date=${to_date}`;

  try {
    const res = await fetch(url);
    const body = await res.text();
    return {
      statusCode: res.status,
      headers: { 'Content-Type': 'application/json' },
      body,
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message }),
    };
  }
}
