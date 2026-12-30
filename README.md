# 한마디 카페

시연 전에 [매장 AI 연결 확인](https://hanmadi-cafe.vercel.app/api/voice?op=status)을 열어 `{"ready":true}`가 표시되는지 확인하세요. 마이크 권한이 없으면 음성 주문 창에 문장을 직접 입력할 수 있습니다.

[주문 화면 열기](https://hanmadi-cafe.vercel.app/) · 터치와 한국어 음성을 함께 쓰는 카페 주문 키오스크

매장이나 포장을 고른 뒤 **음성 주문**에서 “아이스 아메리카노 두 잔과 버터 크루아상 한 개 주세요”라고 말하세요. 인식 결과와 합계 9,800원을 확인한 뒤 **주문 확인 → 주문 접수**를 누르면 시연 번호가 나옵니다. 실제 결제, 매장 접수, 주문 DB 저장은 수행하지 않습니다.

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

## 기반 코드

[EGAL-GBSW/barrier-free-kiosk](https://github.com/EGAL-GBSW/barrier-free-kiosk)의 React 터치 화면, 메뉴 데이터, 접근성 기능과 메뉴 이미지를 기반으로 작업했습니다. 원본 커밋은 SOURCE.txt에 표시합니다. 원본에는 독립적인 재배포 라이선스 파일이 없어 원본 저작물의 권리는 해당 권리자에게 있습니다. 공개 소스 재배포나 상용화 전 권한을 확인하세요. 이 저장소는 별도 이력과 배포 설정을 사용합니다.
