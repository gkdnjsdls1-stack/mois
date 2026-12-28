# Mois 공동구매

[Cloudflare에 배포](https://deploy.workers.cloudflare.com/?url=https://github.com/gkdnjsdls1-stack/mois)

1. Cloudflare에 로그인하고 새 Worker와 D1 데이터베이스를 만든다. 연결 이름은 DB다. 저장소 복제 화면이 나오면 새 이름을 사용한다.
2. ADMIN_PASSWORD는 Cloudflare Secret에만 저장한다. 16자 이상 무작위 비밀번호를 권장한다. 입력란이 없으면 배포 후 Worker 설정의 Variables and Secrets에서 Secret을 추가하고 다시 배포한다. GitHub에는 비밀번호를 쓰지 않는다.
3. Worker 주소로 접속한 뒤 상품 관리에서 로그인하고 상품을 등록한다. 데이터베이스의 표는 첫 요청에 생성된다. 관리자 세션은 최대 8시간 유지된다. 비밀번호를 교체하면 기존 세션이 무효화된다.
4. 다른 브라우저로 Worker 주소를 열어 상품이 보이는지 확인한다. 상품과 사진은 공개되므로 개인정보를 올리지 않는다. 찜만 브라우저별로 저장된다.
5. 기존 Pages는 index.html 시안이다. 연결하려면 shop.html의 endpoint에 Worker의 https 주소를 끝 슬래시 없이 넣고 그 내용을 index.html에 복사한다. 관리 화면은 Worker에서 열린다. 기존 시안의 브라우저 데이터는 자동 이전되지 않는다.

결제 및 주문 수집 기능은 없다. 카톡 문구를 복사해 사용한다.
