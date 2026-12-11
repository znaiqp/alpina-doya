# Doya — BMW ALPINA Bespoke

피그마 KDM의 Desktop - 1 프레임을 바탕으로 구현한 정적 웹사이트입니다.

`dist/index.html`을 브라우저에서 열거나, 아래 명령으로 실행합니다.

```sh
python3 server.py
```

브라우저에서 http://localhost:4173 을 엽니다.

- 첫 화면: 첨부한 영상 자동 재생. 브라우저 정책에 따라 무음으로 시작하며 Sound on으로 소리를 켤 수 있습니다.
- 아래로 스크롤하면 피그마 구성의 헤더가 나타납니다.
- Background는 피그마의 Overview 및 조사 영역을 반영합니다.
- UX Scenario는 피그마 KDM의 사용자 여정(Section 4)을 6단계 챕터로 정리한 페이지입니다. 상단 여정 바가 현재 단계를 표시합니다.
- Product, Space, Branding, Archive는 To be continued 페이지입니다.
- 모바일에서는 6개 탭을 가로로 스크롤할 수 있습니다.

별도 설치나 빌드 과정 없이 `dist` 폴더를 정적 호스팅에 배포할 수 있습니다.
