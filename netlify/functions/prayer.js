exports.handler = async function (event) {
  const { from_date, to_date } = event.queryStringParameters || {};
  const targetDate =
    from_date ||
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }).format(new Date());
  const [year, month] = targetDate.split('-');
  const monthStart = `${year}-${month}-01`;

  const host = ['timing', 'athanplus', 'com'].join('.');
  const target = new URL('https://' + host);
  target.pathname = ['masjid', 'widgets', 'monthly'].join('/');
  target.searchParams.set('theme', '1');
  target.searchParams.set('masjid_id', 'OA8nrVKp');
  target.searchParams.set('date', monthStart);

  try {
    const res = await fetch(target.toString(), {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`);
    const html = await res.text();

    const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m =>
      [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => strip(c[1]))
    );

    const startRows = [];
    const iqamahRows = [];
    let inIqamah = false;

    for (const cells of rows) {
      const joined = cells.join(' ').toUpperCase();
      if (joined.includes('IQAMAH TIMINGS')) {
        inIqamah = true;
        continue;
      }
      const dayMatch = cells.find(c => /^\d{1,2}$/.test(c));
      const times = cells.filter(c => /^\d{1,2}:\d{2}/.test(c));

      if (!inIqamah && dayMatch && times.length >= 6) {
        const dateStr = `${year}-${month}-${dayMatch.padStart(2, '0')}`;
        const zuhrPeriod = times[2].startsWith('11:') ? 'AM' : 'PM';
        startRows.push({
          date: dateStr,
          fajr: `${times[0]} AM`,
          sunrise: `${times[1]} AM`,
          zuhr: `${times[2]} ${zuhrPeriod}`,
          asr: `${times[3]} PM`,
          maghrib: `${times[4]} PM`,
          isha: `${times[5]} PM`,
        });
      } else if (inIqamah && times.length >= 4) {
        const idx = iqamahRows.length;
        const dateStr =
          startRows[idx]?.date || `${year}-${month}-${String(idx + 1).padStart(2, '0')}`;
        const sunset = startRows[idx]?.maghrib || '';
        iqamahRows.push({
          date: dateStr,
          fajr: `${times[0]} AM`,
          zuhr: `${times[1]} PM`,
          asr: `${times[2]} PM`,
          maghrib: cells.some(c => /sunset/i.test(c)) ? sunset : `${times[3]} PM`,
          isha: `${times[times.length - 1]} PM`,
          jummah1: '12:10 PM',
          jummah2: '1:10 PM',
        });
      }
    }

    const filterRange = list =>
      list.filter(r => (!from_date || r.date >= from_date) && (!to_date || r.date <= to_date));

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: {
          salah: filterRange(startRows),
          iqamah: filterRange(iqamahRows),
        },
        _debug: { fetchedUrl: target.toString(), totalRows: rows.length },
      }),
    };
  } catch (err) {
    console.error('Prayer fetch error:', err);
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
