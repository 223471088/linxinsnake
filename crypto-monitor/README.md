# Crypto Monitor — BTC/ETH 实时价格 + 牛市逃顶信号 (静态站)

**特点**
- 前端纯静态：`index.html + app.js + styles.css`
- 价格与K线：CoinGecko API（免费、免 Key）
- 恐惧&贪婪：Alternative.me API（免费）
- 计算指标：RSI(14)、Pi Cycle（111DMA 与 2×350DMA 比值）、价格/200DMA
- 可选 ETF 映射：输入 IBIT/ETHA 每股含币、股数、成本，即可实时估算盈亏

**使用**
1. 把三个文件放到任意静态托管（本地开启 http 服务也行）
2. 直接打开 `index.html` 即可运作
3. 若浏览器/网络限制导致接口失败，请稍后重试（免费API有限流）

**部署建议**
- Netlify / Vercel / GitHub Pages：拖拽上传即可
- 亦可在 Nginx/Apache 作为静态站点托管

> 注意：MVRV、交易所净流入等需要专业数据源（Glassnode/Santiment/Coinglass 等），本版本未集成，预留扩展位可后续接入。
