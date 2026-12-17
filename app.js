const API_ENDPOINT = 'http://data.ekape.or.kr/openapi-data/service/user/farm/farmUniqueNoSearch';

const STORAGE_KEYS = {
  serviceKey: 'ekape_farm_service_key',
  proxyUrl: 'ekape_farm_proxy_url',
  history: 'ekape_farm_history'
};

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<response>
  <header>
    <resultCode>00</resultCode>
    <resultMsg>OK</resultMsg>
  </header>
  <body>
    <items>
      <item>
        <typeGbn>소</typeGbn>
        <farmUniqueNo>403419</farmUniqueNo>
        <farmerNm>이**</farmerNm>
        <addr>충청남도 부여군</addr>
      </item>
    </items>
  </body>
</response>`;

const els = {
  form: document.getElementById('lookup-form'),
  serviceKey: document.getElementById('service-key'),
  saveKey: document.getElementById('save-key'),
  toggleKeyVisibility: document.getElementById('toggle-key-visibility'),
  farmUniqueNo: document.getElementById('farm-unique-no'),
  typeGbnSelect: document.getElementById('type-gbn-select'),
  typeGbnCustom: document.getElementById('type-gbn-custom'),
  proxyUrl: document.getElementById('proxy-url'),
  searchBtn: document.getElementById('search-btn'),
  demoBtn: document.getElementById('demo-btn'),
  alertBox: document.getElementById('alert-box'),
  resultSection: document.getElementById('result-section'),
  resultBadge: document.getElementById('result-badge'),
  resultTitle: document.getElementById('result-title'),
  resultTime: document.getElementById('result-time'),
  resFarmNo: document.getElementById('res-farm-no'),
  resTypeGbn: document.getElementById('res-type-gbn'),
  resFarmerNm: document.getElementById('res-farmer-nm'),
  resAddr: document.getElementById('res-addr'),
  resCode: document.getElementById('res-code'),
  resMsg: document.getElementById('res-msg'),
  rawXml: document.getElementById('raw-xml'),
  historySection: document.getElementById('history-section'),
  historyList: document.getElementById('history-list'),
  clearHistoryBtn: document.getElementById('clear-history-btn')
};

function showAlert(message, isError = false) {
  els.alertBox.textContent = message;
  els.alertBox.classList.toggle('error', isError);
  els.alertBox.classList.remove('hidden');
}

function hideAlert() {
  els.alertBox.classList.add('hidden');
}

function getTypeGbnValue() {
  if (els.typeGbnSelect.value === 'custom') {
    return els.typeGbnCustom.value.trim();
  }
  return els.typeGbnSelect.value;
}

/**
 * 공공데이터포털 인증키는 이미 URL-Encoding된 형태(% 포함)로 복사하거나
 * Decoding된 원문으로 복사하는 경우가 모두 존재하므로 이중 인코딩을 방지합니다.
 */
function formatServiceKeyParam(rawKey) {
  const trimmed = rawKey.trim();
  if (/%[0-9A-Fa-f]{2}/.test(trimmed)) {
    return trimmed;
  }
  return encodeURIComponent(trimmed);
}

function buildRequestUrl(serviceKey, farmUniqueNo, typeGbn, proxyBase) {
  const encodedKey = formatServiceKeyParam(serviceKey);
  const query = `serviceKey=${encodedKey}&farmUniqueNo=${encodeURIComponent(farmUniqueNo)}&typeGbn=${encodeURIComponent(typeGbn)}`;
  const targetUrl = `${API_ENDPOINT}?${query}`;

  const cleanProxy = (proxyBase || '').trim();
  if (!cleanProxy) {
    return targetUrl;
  }
  return `${cleanProxy}${encodeURIComponent(targetUrl)}`;
}

function getTagText(parent, tagName) {
  if (!parent) return '';
  const el = parent.getElementsByTagName(tagName)[0];
  return el ? el.textContent.trim() : '';
}

function parseEkapeXml(xmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('XML 응답을 해석할 수 없습니다.');
  }

  const resultCode = getTagText(doc, 'resultCode') || getTagText(doc, 'returnReasonCode');
  const resultMsg = getTagText(doc, 'resultMsg') || getTagText(doc, 'returnAuthMsg');
  const item = doc.getElementsByTagName('item')[0] || doc.getElementsByTagName('body')[0];

  const farmUniqueNo = getTagText(item, 'farmUniqueNo');
  const typeGbn = getTagText(item, 'typeGbn');
  const farmerNm = getTagText(item, 'farmerNm');
  const addr = getTagText(item, 'addr');

  return {
    resultCode,
    resultMsg,
    farmUniqueNo,
    typeGbn,
    farmerNm,
    addr
  };
}

function formatXmlForDisplay(xmlText) {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    if (doc.querySelector('parsererror')) return xmlText;
    return new XMLSerializer().serializeToString(doc);
  } catch {
    return xmlText;
  }
}

function renderResult(parsed, rawXmlText, isDemo = false) {
  els.resultBadge.textContent = isDemo ? '공식 샘플 미리보기' : '조회 완료';
  els.resultBadge.classList.toggle('demo', isDemo);

  const displayFarmNo = parsed.farmUniqueNo || els.farmUniqueNo.value.trim() || '-';
  els.resultTitle.textContent = `농장식별번호 ${displayFarmNo}`;
  els.resultTime.textContent = new Date().toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  els.resFarmNo.textContent = displayFarmNo;
  els.resTypeGbn.textContent = parsed.typeGbn || '-';
  els.resFarmerNm.textContent = parsed.farmerNm || '정보 없음';
  els.resAddr.textContent = parsed.addr || '정보 없음';
  els.resCode.textContent = parsed.resultCode || '-';
  els.resMsg.textContent = parsed.resultMsg || '-';
  els.rawXml.textContent = formatXmlForDisplay(rawXmlText);

  els.resultSection.classList.remove('hidden');
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistoryItem(entry) {
  const history = loadHistory().filter(
    (item) => !(item.farmUniqueNo === entry.farmUniqueNo && item.typeGbn === entry.typeGbn)
  );
  history.unshift(entry);
  const trimmed = history.slice(0, 8);
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(trimmed));
  renderHistory();
}

function renderHistory() {
  const history = loadHistory();
  if (!history.length) {
    els.historySection.classList.add('hidden');
    els.historyList.innerHTML = '';
    return;
  }

  els.historySection.classList.remove('hidden');
  els.historyList.innerHTML = '';

  history.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-chip';
    btn.textContent = `${item.farmUniqueNo} (${item.label || item.typeGbn})`;
    btn.addEventListener('click', () => {
      els.farmUniqueNo.value = item.farmUniqueNo;
      if (item.typeGbn === '0022') {
        els.typeGbnSelect.value = '0022';
        els.typeGbnCustom.classList.add('hidden');
      } else {
        els.typeGbnSelect.value = 'custom';
        els.typeGbnCustom.classList.remove('hidden');
        els.typeGbnCustom.value = item.typeGbn;
      }
      if (els.serviceKey.value.trim()) {
        els.form.requestSubmit();
      } else {
        showAlert('입력란에 선택된 번호를 채웠습니다. 인증키를 입력하고 조회를 누르세요.');
      }
    });
    els.historyList.appendChild(btn);
  });
}

async function handleLookup(e) {
  e.preventDefault();
  hideAlert();

  const serviceKey = els.serviceKey.value.trim();
  const farmUniqueNo = els.farmUniqueNo.value.trim();
  const typeGbn = getTypeGbnValue();
  const proxyBase = els.proxyUrl.value.trim();

  if (!serviceKey) {
    showAlert('공공데이터포털 서비스 인증키(serviceKey)를 입력하거나 [샘플 데이터 미리보기]를 이용해 주세요.', true);
    els.serviceKey.focus();
    return;
  }
  if (!farmUniqueNo) {
    showAlert('농장식별번호를 입력해 주세요.', true);
    els.farmUniqueNo.focus();
    return;
  }
  if (!typeGbn) {
    showAlert('축종구분 코드를 입력해 주세요.', true);
    return;
  }

  if (els.saveKey.checked) {
    localStorage.setItem(STORAGE_KEYS.serviceKey, serviceKey);
  } else {
    localStorage.removeItem(STORAGE_KEYS.serviceKey);
  }
  localStorage.setItem(STORAGE_KEYS.proxyUrl, proxyBase);

  const requestUrl = buildRequestUrl(serviceKey, farmUniqueNo, typeGbn, proxyBase);

  els.searchBtn.disabled = true;
  els.searchBtn.textContent = '조회 중...';

  try {
    const response = await fetch(requestUrl);
    if (!response.ok) {
      throw new Error(`HTTP 오류 (${response.status})`);
    }
    const xmlText = await response.text();
    const parsed = parseEkapeXml(xmlText);

    if (parsed.resultCode && parsed.resultCode !== '00') {
      renderResult(parsed, xmlText, false);
      showAlert(`API 응답 오류 [${parsed.resultCode}]: ${parsed.resultMsg || '인증키 또는 요청 값을 확인해 주세요.'}`, true);
      return;
    }

    if (!parsed.farmerNm && !parsed.addr && !parsed.farmUniqueNo) {
      renderResult(parsed, xmlText, false);
      showAlert('해당 농장식별번호와 축종구분에 대한 조회 결과가 없습니다.');
      return;
    }

    renderResult(parsed, xmlText, false);
    saveHistoryItem({
      farmUniqueNo,
      typeGbn,
      label: parsed.typeGbn || typeGbn
    });
  } catch (err) {
    const isHttpsPage = window.location.protocol === 'https:';
    const usingDirect = !proxyBase;
    if (isHttpsPage && usingDirect) {
      showAlert(
        'HTTPS(GitHub Pages) 환경에서 HTTP 전용 공공데이터 API 직접 호출이 브라우저 보안 정책(Mixed Content / CORS)으로 차단되었습니다. [연결 및 프록시 설정]에 CORS 프록시 URL을 입력하거나 로컬 HTTP 환경에서 실행해 주세요.',
        true
      );
    } else {
      showAlert(`API 호출 중 오류가 발생했습니다: ${err.message}`, true);
    }
  } finally {
    els.searchBtn.disabled = false;
    els.searchBtn.textContent = '정보 조회하기';
  }
}

// Event bindings
els.typeGbnSelect.addEventListener('change', () => {
  const isCustom = els.typeGbnSelect.value === 'custom';
  els.typeGbnCustom.classList.toggle('hidden', !isCustom);
  if (isCustom) els.typeGbnCustom.focus();
});

els.toggleKeyVisibility.addEventListener('click', () => {
  const isHidden = els.serviceKey.type === 'password';
  els.serviceKey.type = isHidden ? 'text' : 'password';
  els.toggleKeyVisibility.textContent = isHidden ? '숨기기' : '보기';
});

els.demoBtn.addEventListener('click', () => {
  hideAlert();
  els.farmUniqueNo.value = '403419';
  els.typeGbnSelect.value = '0022';
  els.typeGbnCustom.classList.add('hidden');
  const parsed = parseEkapeXml(SAMPLE_XML);
  renderResult(parsed, SAMPLE_XML, true);
});

els.clearHistoryBtn.addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEYS.history);
  renderHistory();
});

els.form.addEventListener('submit', handleLookup);

// Initialize persisted values
const savedKey = localStorage.getItem(STORAGE_KEYS.serviceKey);
if (savedKey) els.serviceKey.value = savedKey;

const savedProxy = localStorage.getItem(STORAGE_KEYS.proxyUrl);
if (savedProxy) els.proxyUrl.value = savedProxy;

renderHistory();
