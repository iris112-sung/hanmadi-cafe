**[한마디 카페 시연하기 ↗](https://hanmadi-cafe.vercel.app/)**

**[기술 발표 자료 다운로드 (PPTX, 2페이지) ↗](https://raw.githubusercontent.com/iris112-sung/hanmadi-cafe/main/docs/hanmadi-cafe-technical-presentation.pptx)**

# 한마디 카페

한국어로 말하거나 화면을 터치해 메뉴를 고르고, 주문 내역과 금액을 확인하는 카페 키오스크입니다.

<img src="docs/screenshots/01-start.jpg" width="100%" alt="매장과 포장 중 이용 방법을 선택하는 한마디 카페 시작 화면">

## 주문 화면

### 메뉴와 옵션 선택

메뉴를 누르면 온도, 크기, 샷 수와 수량을 고를 수 있습니다. 아래 예시에서는 아이스 아메리카노 두 잔을 담고 베이커리에서 버터 크루아상을 추가합니다.

| 전체 메뉴 | 옵션과 수량 |
| :---: | :---: |
| <img src="docs/screenshots/02-menu.jpg" width="100%" alt="음료 6종과 카테고리별 메뉴 탐색"> | <img src="docs/screenshots/03-options.jpg" width="100%" alt="아이스 아메리카노 두 잔 선택, 합계 6,000원"> |

| 장바구니에 담긴 음료 | 베이커리 메뉴 |
| :---: | :---: |
| <img src="docs/screenshots/04-cart.jpg" width="100%" alt="전체 메뉴에서 장바구니에 담긴 아메리카노 두 잔"> | <img src="docs/screenshots/14-bakery.jpg" width="100%" alt="케이크와 크루아상이 보이는 베이커리 카테고리"> |

### 음성 주문과 AI 추천

**음성 주문**을 누르고 “아이스 아메리카노 두 잔과 버터 크루아상 한 개 주세요”라고 말해 보세요. 아래 캡처에서는 같은 문장을 직접 입력했습니다. AI가 정리한 수량과 합계 **9,800원**을 확인한 뒤 “주문 확인”으로 금액 안내를 듣고 “결제 완료”라고 말하거나 바로 “결제해 줘”라고 말하면 시연 접수가 완료됩니다. **주문 확인** 버튼도 이용할 수 있습니다.

| 주문 문장 입력 | 주문 반영과 음성 안내 준비 |
| :---: | :---: |
| <img src="docs/screenshots/06-entry.jpg" width="100%" alt="마이크를 사용하기 어려울 때 주문을 직접 입력하는 창"> | <img src="docs/screenshots/07-voice.jpg" width="100%" alt="아메리카노 두 잔과 버터 크루아상 한 개의 주문이 반영되고 안내를 준비하는 화면"> |

음성 인식 중에는 마이크 상태가 표시되며 **말하기 완료**로 현재 발화를 전송할 수 있습니다. **음성 취소**로 안내와 인식을 중지해도 담은 메뉴는 유지됩니다.

| 마이크 연결 및 듣는 중 | 음성 주문 중지 |
| :---: | :---: |
| <img src="docs/screenshots/16-voice-listening.jpg" width="100%" alt="마이크 연결 완료와 말하기 완료·음성 취소 버튼"> | <img src="docs/screenshots/17-voice-paused.jpg" width="100%" alt="음성 주문을 중지한 뒤에도 주문 내역이 남아 있는 화면"> |

“커피가 안 들어가는 딸기 음료를 추천해 주세요”라고 물으면 메뉴판에서 조건에 맞는 음료를 골라 안내합니다.

<img src="docs/screenshots/15-recommend.jpg" width="720" alt="딸기 음료를 요청하자 리얼 딸기 밀크를 추천한 모습">

### 최종 확인과 접수 완료

온도와 수량, 합계를 확인하고 **주문 접수**를 누르면 시연 번호가 나옵니다. 실제 결제나 매장 전송은 발생하지 않습니다.

| 주문 확인 | 접수 완료 |
| :---: | :---: |
| <img src="docs/screenshots/08-review.jpg" width="100%" alt="매장 주문 3개 합계 9,800원과 이전으로 버튼"> | <img src="docs/screenshots/09-complete.jpg" width="100%" alt="접수 완료 후 시연 번호와 주문 내역을 확인하는 화면"> |

### 큰글씨와 최대 글씨

화면 오른쪽 위에서 글자 크기를 바꿀 수 있습니다. **최대**를 선택하면 한 화면에 두 개씩 표시해 메뉴 이름과 가격을 크게 읽을 수 있습니다.

| 큰글씨 | 최대 |
| :---: | :---: |
| <img src="docs/screenshots/05-large.jpg" width="100%" alt="큰글씨로 본 베이커리 메뉴와 장바구니"> | <img src="docs/screenshots/13-accessibility.jpg" width="100%" alt="최대 글씨로 확대한 아메리카노와 라떼"> |

### 모바일 주문

휴대폰 너비 390px에서 **포장**을 고르고 아이스 아메리카노에 샷을 하나 추가한 예시입니다.

| 주문 시작 | 모바일 메뉴 | 샷 추가 | 포장 주문 확인 |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/10-mobile-start.jpg" width="100%" alt="모바일 매장과 포장 선택"> | <img src="docs/screenshots/11-mobile-menu.jpg" width="100%" alt="모바일 메뉴 목록과 카테고리"> | <img src="docs/screenshots/11-mobile-options.jpg" width="100%" alt="모바일 아메리카노 한 잔에 샷 한 개 추가"> | <img src="docs/screenshots/12-mobile-review.jpg" width="100%" alt="모바일 포장 주문 합계 3,500원"> |

## 음성 시연 준비

시연 전에 [매장 AI 연결 확인](https://hanmadi-cafe.vercel.app/api/voice?op=status)을 열어 `{"ready":true}`가 표시되는지 확인하세요. 마이크 권한이 없으면 음성 주문 창에 문장을 직접 입력할 수 있습니다.

## 배포 구조

브라우저의 React 화면에서 마이크를 허용하면 AudioWorklet이 16 kHz PCM을 수집합니다. Vercel 함수가 요청에 서명하고 PC의 한마디 전용 중계기로 전달합니다. PC에서 Whisper large-v3-turbo로 인식한 텍스트를 Qwen3 14B가 메뉴와 옵션으로 변환합니다. 메뉴판으로 가격과 수량을 다시 검사하고 Supertonic 3로 결과를 읽어 줍니다. 사용자가 “주문 확인”이라고 말하면 합계와 내역을 안내합니다. “결제 완료”, “주문 완료” 또는 “결제해 줘”라고 말하면 시연 주문이 바로 접수됩니다. 음성 화면의 말하기 완료 버튼으로 현재 발화를 전송하고, 음성 취소 버튼으로 인식 및 안내를 중지할 수 있습니다. 안내 중에는 안내 건너뛰고 말하기 버튼을 이용할 수 있습니다.

시연 PC가 꺼져 있어도 화면과 터치 주문, 기본 문장 인식은 사용할 수 있습니다. 매장 AI와 연결되지 않으면 지원되는 브라우저에서 기본 한국어 음성 인식과 음성 합성으로 전환하며 기본 메뉴 인식으로 주문을 처리합니다. 브라우저 음성 인식의 지원 여부와 처리 방식은 기기 및 브라우저에 따라 달라집니다. 자유 문장 AI 분석과 매장 메뉴판 AI 초안에는 PC 모델이 필요합니다. 음성과 주문 문장은 Vercel 및 Pinggy를 통과합니다. 앱은 주문 음성을 파일로 저장하지 않습니다. 공개 시연에서 개인정보를 말하지 마세요.

## 개발 실행

Node.js 24와 npm을 설치하고 저장소 루트에서 다음을 실행합니다.

    npm ci
    npm test
    npm run build
    npm run dev

AI 구동 PC는 Windows x64, NVIDIA CUDA 호환 GPU와 OpenSSH 클라이언트를 사용합니다. 이 PC에 준비된 추론 런타임이 127.0.0.1의 28763, 28764, 28765 포트에서 실행 중이면 그대로 사용합니다. 기존 모델 서버가 다른 포트를 사용하는 경우 CAFE_RUNTIME_PORT, CAFE_LLM_PORT, CAFE_STT_PORT를 지정합니다. GPU 메모리가 부족하면 CAFE_GPU_LAYERS를 조정할 수 있으며 0으로 설정하면 음성 인식과 주문 모델을 CPU로 실행합니다. 기존 런타임이 없으면 CAFE_MODELS가 가리키는 폴더에서 pc/runtime.cjs가 모델을 시작합니다.

- q3.gguf 및 llama/llama-server.exe — Qwen3 14B Q4_K_M과 CUDA용 llama.cpp
- turbo.bin 및 stt/Release/whisper-server.exe — Whisper large-v3-turbo 및 whisper.cpp
- py/python.exe 및 tts/ — Python 3.12, supertonic 1.3.1, numpy, soundfile, Supertonic 3 모델과 voice_styles

한국어 안내는 설치된 Supertonic 3 INT8 경량 모델(`tts-int8/`)을 우선 사용합니다. 모델 준비는 `node pc/prepare-tts.js`로 실행하며 공개 모델 파일의 고정 버전과 SHA-256을 확인합니다. 설치 폴더는 약 103 MiB이며, 원본 모델은 약 383 MiB입니다. 경량 모델은 5회 합성 단계와 짧은 문장 캐시를 사용하고, 화면은 긴 안내를 문장별로 재생하여 시작 지연을 줄입니다. 원본 모델을 사용하려면 CAFE_TTS_VARIANT를 fp32로 설정합니다. 모델 준비 스크립트는 [Supertonic 3 INT8 파생 모델](https://huggingface.co/askurios8/supertonic-3-int8)의 mixed-fast 버전을 사용합니다.

로컬 테스트는 PC에서 npm run bridge와 npm run dev를 각각 실행합니다. 로컬 중계기는 127.0.0.1:29871에만 바인딩합니다. 기존 포트가 다른 프로그램에 점유되어 기본 포트를 변경했으며 `CAFE_BRIDGE_PORT`로 지정할 수 있습니다.

## Vercel 시연

Vercel 프로젝트의 Production 환경변수 CAFE_RELAY_KEY와 PC의 %LOCALAPPDATA%\HanmadiCafe\relay.secret에 동일한 32바이트 무작위 키를 64자리 16진수로 설정합니다. 비밀값은 프런트엔드와 Git에서 제외합니다. CAFE_URL을 자신의 프로덕션 주소로 지정하고 start-cafe.cmd를 실행하세요. 이 PC의 중계기는 임시 주소를 서명해서 90초 간격으로 Vercel에 알리며 종료된 터널을 다시 연결합니다. 진단은 /api/voice?op=status 에서 확인합니다. Vercel 런타임 캐시에는 터널 호스트명과 최신 공개 메뉴판을 유지합니다.

## 사장님 메뉴 관리

매장 PC에서 중계기가 실행 중일 때 브라우저로 http://127.0.0.1:19872/ 에 접속합니다. AI 모델 없이 메뉴를 직접 등록하려면 `node pc/start.js`로 로컬 중계기만 실행하고 `npm run dev`로 주문 화면을 열 수 있습니다.

온라인 관리 화면은 [사장님 관리](https://hanmadi-cafe.vercel.app/owner/)에서 접속할 수 있습니다. 매장 PC의 로컬 관리 화면에서 12자리 로그인 코드를 확인하고 입력하세요. 코드는 10분마다 갱신되며 로그인 세션은 최대 8시간 유지됩니다. 온라인 메뉴판 업로드는 4 MB까지 지원하고, 기존 로컬 화면은 8 MB까지 지원합니다. 온라인 관리 화면도 매장 PC 중계기를 통해 동일한 메뉴판에 접속합니다.

| 온라인 사장님 로그인 | 메뉴판 사진·엑셀 가져오기 |
| :---: | :---: |
| <img src="docs/screenshots/18-owner-login.jpg" width="100%" alt="사장님 전용 로그인 화면"> | <img src="docs/screenshots/20-owner-import.jpg" width="100%" alt="사진 또는 엑셀로 메뉴판을 등록하고 AI 초안을 만드는 화면"> |

<img src="docs/screenshots/19-owner-menu.jpg" width="100%" alt="메뉴별 가격, 온도, 라지 및 샷 추가금, 별칭, 알레르기와 품절 여부를 수정하는 화면">

1. **메뉴판 가져오기**에서 JPG, PNG, XLSX 파일을 선택합니다. 사진은 Windows OCR로 읽으며 한국어 OCR 언어팩이 필요합니다. 엑셀은 첫 번째 시트를 읽습니다.
2. 인식된 내용을 확인하고 **AI 초안 만들기**를 누르거나 **직접 등록**으로 입력합니다. 모델이 제안한 이름, 가격, 알레르기, 온도, 크기 및 샷 추가금, 별칭을 검토합니다.
3. 가격과 알레르기 확인란을 체크하고 **메뉴판 저장**을 누릅니다. 고객 주문 시작 화면을 새로고침하면 반영됩니다.
4. 영업 중 품절 표시와 가격을 수정할 수 있습니다. 인식하지 못한 주문에서 필요한 표현만 골라 메뉴 별칭으로 등록할 수 있습니다.

기본 메뉴는 `src/components/menu/catalog.json`에 있고 변경한 메뉴판은 `%LOCALAPPDATA%\HanmadiCafe\catalog.json`에 저장됩니다. 주문 화면과 PC 주문 모델은 동일한 메뉴 데이터와 메뉴별 추가금으로 계산하며 메뉴 변경 때 재배포할 필요가 없습니다. 이미 시작된 주문은 메뉴판 변경 시 새로 시작하도록 안내합니다. 등록한 사진은 OCR 처리를 위해 임시 파일로만 사용합니다.