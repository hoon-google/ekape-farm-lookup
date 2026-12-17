# 축산물품질평가원 농장식별번호 정보 조회

[공공데이터포털 — 축산물품질평가원_농장식별번호정보 (15106233)](https://www.data.go.kr/data/15106233/openapi.do) Open API를 이용해 농장식별번호(`farmUniqueNo`)와 축종구분(`typeGbn`)으로 농장경영자명 및 사육지 정보를 조회하는 정적 웹 애플리케이션(HTML / CSS / JS)입니다.

## API 명세 요약

- **요청 주소**: `http://data.ekape.or.kr/openapi-data/service/user/farm/farmUniqueNoSearch`
- **요청 변수**:
  - `serviceKey` (필수): 공공데이터포털 인증키
  - `farmUniqueNo` (필수): 농장식별번호 (예: `403419`)
  - `typeGbn` (필수): 축종구분 코드 (예: `0022` = 소)
- **응답 항목**:
  - `resultCode`, `resultMsg`: 결과 코드 및 메시지
  - `typeGbn`: 축종구분
  - `farmUniqueNo`: 농장식별번호
  - `farmerNm`: 농장경영자명
  - `addr`: 사육지(시군구)

## GitHub Pages(HTTPS)에서 호출 시 참고

`data.ekape.or.kr` 엔드포인트는 HTTP 전용이며 CORS 헤더(`Access-Control-Allow-Origin`)를 반환하지 않습니다. 따라서 `https://`로 제공되는 GitHub Pages에서 직접 호출할 경우 브라우저가 요청을 차단합니다.

개인용 Cloudflare Worker 등을 프록시로 배포한 뒤, 앱 내 **연결 및 프록시 설정 → CORS 프록시 URL**에 `https://your-worker.workers.dev/?url=` 형태로 입력하면 정상 조회할 수 있습니다.

```js
// Cloudflare Worker 예시 (data.ekape.or.kr 전용 프록시)
export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS'
        }
      });
    }
    const reqUrl = new URL(request.url);
    const target = reqUrl.searchParams.get('url');
    if (!target || !target.startsWith('http://data.ekape.or.kr/')) {
      return new Response('Invalid target', { status: 400 });
    }
    const upstream = await fetch(target);
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
};
```
