const $ = (id) => document.getElementById(id);
const formatUsd = (v) => (v===null||v===undefined? '-' : '$' + Number(v).toLocaleString(undefined,{maximumFractionDigits:2}));

function statusLabel(value, ranges) {
  if (value === null || value === undefined || Number.isNaN(value)) return {text:'-', cls:''};
  if (value >= ranges.danger) return {text: '危险', cls: 'danger'};
  if (value >= ranges.warn) return {text: '预警', cls: 'warn'};
  return {text: '安全', cls: 'safe'};
}
function statusLabelInverse(value, ranges) { return statusLabel(value, ranges); }

async function fetchJSON(url) {
  const r = await fetch(url, {headers: {'accept': 'application/json'}});
  if (!r.ok) {
    const txt = await r.text().catch(()=>'');
    throw new Error(`HTTP ${r.status} – ${txt.slice(0,120)}`);
  }
  return await r.json();
}

async function fetchPrices() {
  try {
    const url = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true&precision=2';
    const j = await fetchJSON(url);
    const btc = j.bitcoin, eth = j.ethereum;
    if (!btc || !eth) throw new Error('价格返回为空');
    $('btcPrice').textContent = formatUsd(btc.usd);
    $('ethPrice').textContent = formatUsd(eth.usd);
    $('btcChange').textContent = (btc.usd_24h_change>=0?'+':'') + Number(btc.usd_24h_change||0).toFixed(2) + '%';
    $('ethChange').textContent = (eth.usd_24h_change>=0?'+':'') + Number(eth.usd_24h_change||0).toFixed(2) + '%';
  } catch(e) { console.error(e); }
}

// --- math helpers ---
function sma(values, period) {
  const out = new Array(values.length).fill(null); let sum = 0;
  for (let i=0;i<values.length;i++) {
    sum += values[i];
    if (i>=period) sum -= values[i-period];
    if (i>=period-1) out[i] = sum/period;
  }
  return out;
}
function rsi(values, period=14) {
  const out = new Array(values.length).fill(null);
  let gains=0, losses=0;
  for (let i=1;i<=period;i++) {
    const diff = values[i]-values[i-1];
    if (diff>=0) gains += diff; else losses -= diff;
  }
  let avgGain = gains/period, avgLoss = losses/period;
  out[period] = 100 - (100 / (1 + (avgGain/(avgLoss||1e-9))));
  for (let i=period+1;i<values.length;i++) {
    const diff = values[i]-values[i-1];
    const gain = Math.max(diff,0), loss = Math.max(-diff,0);
    avgGain = (avgGain*(period-1) + gain)/period;
    avgLoss = (avgLoss*(period-1) + loss)/period;
    out[i] = 100 - (100 / (1 + (avgGain/(avgLoss||1e-9))));
  }
  return out;
}

async function fetchCloses(coinId) {
  // Primary: market_chart (370 days)
  const primary = `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=370&interval=daily&precision=2`;
  try {
    const j = await fetchJSON(primary);
    if (!j || !Array.isArray(j.prices)) throw new Error('prices 缺失');
    return j.prices.map(p=>p[1]);
  } catch (e) {
    console.warn('primary failed:', e.message);
    // Fallback: ohlc (365 days) → use close
    const fallback = `https://api.coingecko.com/api/v3/coins/${coinId}/ohlc?vs_currency=usd&days=365`;
    const arr = await fetchJSON(fallback);
    if (!Array.isArray(arr)) throw new Error('fallback ohlc 缺失');
    return arr.map(row => row[4]); // close
  }
}

async function computeIndicators(coinId) {
  try {
    const closes = await fetchCloses(coinId);
    if (!closes || closes.length < 200) throw new Error('历史数据不足');
    const sma111 = sma(closes, 111);
    const sma350 = sma(closes, 350);
    const two350 = sma350.map(v => v===null? null : v*2);
    const last = closes.length - 1;

    const rsiArr = rsi(closes, 14);
    const rsiLast = rsiArr[last];
    const piRatio = (sma111[last] && two350[last]) ? (sma111[last] / two350[last]) : null;

    const sma200 = sma(closes, 200);
    const ratio200 = (sma200[last]) ? (closes[last] / sma200[last]) : null;

    const isBTC = (coinId === 'bitcoin');
    if (isBTC) {
      $('btcRSI').textContent = rsiLast?.toFixed(2) ?? '-';
      let s = statusLabel(rsiLast, {warn:70, danger:80});
      $('btcRSIStatus').textContent = s.text; $('btcRSIStatus').className = 'status ' + s.cls;

      $('btcPi').textContent = piRatio?.toFixed(3) ?? '-';
      s = statusLabel(piRatio, {warn:0.95, danger:1.00});
      $('btcPiStatus').textContent = s.text; $('btcPiStatus').className = 'status ' + s.cls;

      $('btc200x').textContent = ratio200?.toFixed(2) ?? '-';
      s = statusLabel(ratio200, {warn:1.8, danger:2.2});
      $('btc200xStatus').textContent = s.text; $('btc200xStatus').className = 'status ' + s.cls;
    } else {
      $('ethRSI').textContent = rsiLast?.toFixed(2) ?? '-';
      let s = statusLabel(rsiLast, {warn:70, danger:80});
      $('ethRSIStatus').textContent = s.text; $('ethRSIStatus').className = 'status ' + s.cls;

      $('ethPi').textContent = piRatio?.toFixed(3) ?? '-';
      s = statusLabel(piRatio, {warn:0.95, danger:1.00});
      $('ethPiStatus').textContent = s.text; $('ethPiStatus').className = 'status ' + s.cls;

      $('eth200x').textContent = ratio200?.toFixed(2) ?? '-';
      s = statusLabel(ratio200, {warn:1.8, danger:2.2});
      $('eth200xStatus').textContent = s.text; $('eth200xStatus').className = 'status ' + s.cls;
    }
  } catch(e) {
    console.error(e);
    alert('指标计算失败：' + e.message + '\\n（可能是免费 API 限流或网络受阻，稍后再点“计算指标”即可）');
  }
}

async function fetchFNG() {
  try {
    const j = await fetchJSON('https://api.alternative.me/fng/?limit=1');
    const v = Number(j.data?.[0]?.value);
    $('fngValue').textContent = v || '-';
    const s = statusLabelInverse(v, {warn:80, danger:90});
    $('fngStatus').textContent = '状态：' + s.text;
    $('fngStatus').className = 'status ' + s.cls;
  } catch(e) { console.error(e); }
}

function calcETF() {
  const btc = Number($('btcPrice').textContent.replace(/[^0-9.]/g,''));
  const eth = Number($('ethPrice').textContent.replace(/[^0-9.]/g,''));
  if (!btc || !eth) { alert('请先刷新价格'); return; }

  const ibitCoeff = Number($('ibitCoeff').value);
  const ethaCoeff = Number($('ethaCoeff').value);
  const ibitShares = Number($('ibitShares').value);
  const ethaShares = Number($('ethaShares').value);
  const ibitCost = Number($('ibitCost').value);
  const ethaCost = Number($('ethaCost').value);

  const ibitFair = ibitCoeff * btc;
  const ethaFair = ethaCoeff * eth;

  $('ibitFair').textContent = formatUsd(ibitFair.toFixed(2));
  $('ethaFair').textContent = formatUsd(ethaFair.toFixed(2));

  const ibitPnL = (ibitFair - ibitCost) * ibitShares;
  const ethaPnL = (ethaFair - ethaCost) * ethaShares;

  $('ibitPnL').textContent = formatUsd(ibitPnL.toFixed(2));
  $('ethaPnL').textContent = formatUsd(ethaPnL.toFixed(2));
}

// Bindings
document.addEventListener('DOMContentLoaded', () => {
  $('refreshPrices').addEventListener('click', fetchPrices);
  $('refreshFNG').addEventListener('click', fetchFNG);
  document.querySelectorAll('.refreshIndicators').forEach(btn => {
    btn.addEventListener('click', () => computeIndicators(btn.dataset.coin));
  });
  $('calcETF').addEventListener('click', calcETF);

  fetchPrices(); fetchFNG();
  setInterval(fetchPrices, 30000);
});
