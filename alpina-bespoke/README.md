# Doya — BMW ALPINA Bespoke

피그마 KDM의 Desktop - 1 프레임을 바탕으로 구현한 정적 웹사이트입니다.

`dist/index.html`을 브라우저에서 열거나, 아래 명령으로 실행합니다.

```sh
python3 server.py
```

브라우저에서 http://localhost:4173 을 엽니다.

- 첫 화면: 브랜드 필름(assets/doya-film-web.mp4)을 소리와 함께 자동 재생합니다. 브라우저가 소리 자동재생을 막으면 무음으로 시작하고, 첫 클릭·탭·키 입력 때 소리가 켜집니다. 마우스를 움직이면 재생/정지, 소리, 음량 조절이 나타납니다.
- 아래로 스크롤하면 피그마 구성의 헤더가 나타납니다.
- Background는 피그마의 Overview 및 조사 영역을 반영합니다.
- UX Scenario는 피그마 2026-BMW의 Desktop - 2 / UX Scenario 프레임을 반영한 페이지입니다. 첫 메인컷은 화면 비율과 관계없이 화면을 꽉 채우고(object-fit: cover), 그 위의 여정 바는 스크롤하면 헤더 아래에 붙어 현재 단계를 표시합니다.
- 영상은 `dist/assets/scenario/video/`에 있으며, 화면에 보일 때만 불러와 재생합니다(무음 반복). 각 영상의 첫 장면 이미지가 포스터로 쓰입니다.
- Branding은 피그마의 Desktop - 3 / Branding 프레임을 반영합니다. 챕터 바로가기, 키비주얼과 모티프 선택, 다섯 브랜드 컬러에 정지하는 Alpine Light, 어플리케이션 이미지 확대를 지원합니다.
- Product, Space, Archive는 To be continued 페이지입니다.
- 모바일에서는 6개 탭을 가로로 스크롤할 수 있습니다.

별도 설치나 빌드 과정 없이 `dist` 폴더를 정적 호스팅에 배포할 수 있습니다.
