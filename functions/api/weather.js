/* 동인천역의 지금 날씨(비/눈/없음). Cloudflare Pages Function: /api/weather
   기상청 단기예보 조회서비스의 초단기실황(강수형태 PTY, 1시간 강수량 RN1)을 읽는다.
   인증키는 코드에 쓰지 않고 Cloudflare Pages의 비밀 환경변수 KMA_SERVICE_KEY(일반 인증키 Decoding)에 둔다.
   키가 없거나 기상청이 응답하지 않으면 "none"을 돌려줘 화면에는 아무 효과도 없다. */
const GRID = { nx: 54, ny: 125 }; /* 동인천역(37.4752, 126.6329)의 기상청 격자 */
const TYPES = { 1: "rain", 2: "sleet", 3: "snow", 5: "rain", 6: "sleet", 7: "snow" };

/* 세기 1(약함)·2(보통)·3(강함). RN1은 1시간 강수량(mm)이고, 눈은 녹인 물의 양이라 기준이 낮다.
   빗방울·눈날림(PTY 5~7)은 늘 약함이다. */
function strength(pty, rn1) {
  if (pty >= 5) return 1;
  const [normal, strong] = pty === 3 ? [0.5, 2] : [1, 5];
  return rn1 >= strong ? 3 : rn1 >= normal ? 2 : 1;
}

function reply(weather, seconds, level) {
  return new Response(JSON.stringify({ weather, level }), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=" + seconds }
  });
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.KMA_SERVICE_KEY) return reply("none", 60);

  /* 10분 동안은 저장해 둔 답을 쓴다(호출 한도 보호) */
  const cacheKey = new Request(new URL("/api/weather", request.url));
  const hit = await caches.default.match(cacheKey);
  if (hit) return hit;

  /* 실황은 매시 정각 자료가 조금 늦게 올라오므로 15분 전 시각의 정시를 요청한다(한국 시간) */
  const t = new Date(Date.now() + 9 * 3600000 - 15 * 60000).toISOString();
  const query = new URLSearchParams({
    serviceKey: env.KMA_SERVICE_KEY, dataType: "JSON", numOfRows: "20", pageNo: "1",
    base_date: t.slice(0, 10).replace(/-/g, ""), base_time: t.slice(11, 13) + "00",
    nx: GRID.nx, ny: GRID.ny
  });

  try {
    const res = await fetch("https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst?" + query,
      { signal: AbortSignal.timeout(5000) });
    const items = (await res.json()).response.body.items.item;
    const pty = items.find((i) => i.category === "PTY");
    const code = Number(pty.obsrValue);
    const rn1 = parseFloat((items.find((i) => i.category === "RN1") || {}).obsrValue) || 0;
    const response = TYPES[code] ? reply(TYPES[code], 600, strength(code, rn1)) : reply("none", 600);
    waitUntil(caches.default.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    return reply("none", 60);
  }
}
