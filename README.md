**[한마디 카페 시연하기 ↗](https://hanmadi-cafe.vercel.app/)**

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
| <img src="docs/screenshots/04-cart.jpg" width="100%" alt="베이커리 탭 아래 장바구니에 담긴 아메리카노 두 잔"> | <img src="docs/screenshots/14-bakery.jpg" width="100%" alt="케이크와 크루아상이 보이는 메뉴판 두 번째 페이지"> |

### 음성 주문과 AI 추천

**음성 주문**을 누르고 “아이스 아메리카노 두 잔과 버터 크루아상 한 개 주세요”라고 말해 보세요. 아래 캡처에서는 같은 문장을 직접 입력했습니다. AI가 정리한 수량과 합계 **9,800원**을 확인한 뒤 **주문 확인**을 누르세요.

| 주문 문장 입력 | 주문 내역과 음성 안내 |
| :---: | :---: |
| <img src="docs/screenshots/06-entry.jpg" width="100%" alt="마이크를 사용하기 어려울 때 주문을 직접 입력하는 창"> | <img src="docs/screenshots/07-voice.jpg" width="100%" alt="아메리카노 두 잔과 버터 크루아상 한 개의 가격을 읽어 주는 화면"> |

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

| 주문 시작 | 샷 추가 | 포장 주문 확인 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/10-mobile-start.jpg" width="100%" alt="모바일 매장과 포장 선택"> | <img src="docs/screenshots/11-mobile-options.jpg" width="100%" alt="모바일 아메리카노 한 잔에 샷 한 개 추가"> | <img src="docs/screenshots/12-mobile-review.jpg" width="100%" alt="모바일 포장 주문 합계 3,500원"> |

## 음성 시연 준비

시연 전에 [매장 AI 연결 확인](https://hanmadi-cafe.vercel.app/api/voice?op=status)을 열어 `{"ready":true}`가 표시되는지 확인하세요. 마이크 권한이 없으면 음성 주문 창에 문장을 직접 입력할 수 있습니다.

## 배포 구조

브라우저의 React 화면에서 마이크를 허용하면 AudioWorklet이 16 kHz PCM을 수집합니다. Vercel 함수가 요청에 서명하고 PC의 한마디 전용 중계기로 전달합니다. PC에서 Whisper large-v3-turbo로 인식한 텍스트를 Qwen3 14B가 메뉴와 옵션으로 변환합니다. 메뉴판으로 가격과 수량을 다시 검사하고 Supertonic 3로 결과를 읽어 줍니다. 사용자가 **주문 확인**을 눌러야 다음 화면으로 이동합니다.

시연 PC가 꺼져 있어도 화면과 터치 주문, 기본 문장 인식은 사용할 수 있습니다. 음성 및 자유 문장 분석에는 PC와 터널이 필요합니다. 음성과 주문 문장은 Vercel 및 Pinggy를 통과합니다. 앱은 주문 음성을 파일로 저장하지 않습니다. 공개 시연에서 개인정보를 말하지 마세요.

## 개발 실행

Node.js 24와 npm을 설치하고 저장소 루트에서 다음을 실행합니다.

    npm ci
    npm test
    npm run build
    npm run dev

AI 구동 PC는 Windows x64, NVIDIA CUDA 호환 GPU와 OpenSSH 클라이언트를 사용합니다. 이 PC에 준비된 추론 런타임이 127.0.0.1의 18763, 18764, 18765 포트에서 실행 중이면 그대로 사용합니다. 기존 런타임이 없으면 CAFE_MODELS가 가리키는 폴더에서 pc/runtime.cjs가 모델을 시작합니다.

- q3.gguf 및 llama/llama-server.exe — Qwen3 14B Q4_K_M과 CUDA용 llama.cpp
- turbo.bin 및 stt/Release/whisper-server.exe — Whisper large-v3-turbo 및 whisper.cpp
- py/python.exe 및 tts/ — Python 3.12, supertonic 1.3.1, numpy, soundfile, Supertonic 3 모델과 voice_styles

로컬 테스트는 PC에서 npm run bridge와 npm run dev를 각각 실행합니다. 로컬 중계기는 127.0.0.1에만 바인딩합니다.

## Vercel 시연

Vercel 프로젝트의 Production 환경변수 CAFE_RELAY_KEY와 PC의 %LOCALAPPDATA%\HanmadiCafe\relay.secret에 동일한 32바이트 무작위 키를 64자리 16진수로 설정합니다. 비밀값은 프런트엔드와 Git에서 제외합니다. CAFE_URL을 자신의 프로덕션 주소로 지정하고 start-cafe.cmd를 실행하세요. 이 PC의 중계기는 임시 주소를 서명해서 90초 간격으로 Vercel에 알리며 종료된 터널을 다시 연결합니다. 진단은 /api/voice?op=status 에서 확인합니다. Vercel의 한국 리전 런타임 캐시에는 터널 호스트명만 짧게 유지합니다.
