# Greendew — сайт-портфолио

Публичная версия: **https://greendew.ru/**  
`www.greendew.ru` → редирект на apex; `http://` → `https://`.  
GitHub Pages: https://osagovrn.github.io/Greendew/ → редирект на greendew.ru.

Статический сайт-портфолио Евгения: веб-разработка, дизайн и SEO в Воронеже.
14 языковых версий: русская (`index.html`) + `en`, `zh`, `ar`, `fa`, `tk`, `az`,
`fr`, `uz`, `tg`, `kk`, `ky`, `hy`, `ka`.

## Структура

- `index.html` — русская версия; `en.html` … `ka.html` — остальные языки.
- `styles.css`, `app.js` — стили и логика (сцена, три времени суток, 3D-карточки,
  меню, звук, анимация текста).
- `assets/` — фоны (AVIF/WebP), работы, шрифты, логотипы, музыка.
- `404.html`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, `favicon.ico`.
- `ЛИЦЕНЗИИ.md` — лицензии шрифтов и контента.

## Публикация

GitHub Pages публикует содержимое ветки `main` из корня репозитория;
подключён custom domain `greendew.ru` (файл `CNAME`), HTTPS enforced.
Сайт использует относительные пути, поэтому работает и в подпапке.
Файл `.nojekyll` отключает обработку Jekyll.

Обновление сайта: пересобрать его в рабочем проекте, скопировать содержимое
`Greendew-сайт/` в этот репозиторий (кроме `README.md`, `.nojekyll` и `.git`),
закоммитить и отправить в `main`.

## Домен

Домен `greendew.ru` подключён 17.12.2026. DNS обслуживает Beget, зона
`greendew.ru` (NS `ns1/ns2.beget.com`, `.pro`, `.ru`):

- apex `@`: `A 185.199.108.153`, `185.199.109.153`, `185.199.110.153`,
  `185.199.111.153` + `AAAA 2606:50c0:8000::153`, `2606:50c0:8001::153`,
  `2606:50c0:8002::153`, `2606:50c0:8003::153` (dual-stack GitHub Pages);
- `www`: `CNAME osagovrn.github.io.` (GitHub редиректит на apex);
- лишние записи удалены: старый `A 87.236.19.26`, MX 10/20, SPF TXT и подзоны
  `autoconfig`/`autodiscover` (почта на домене не используется — 0 ящиков).

В настройках Pages: custom domain `greendew.ru`, HTTPS enforced;
сертификат выдан на `greendew.ru` и `www.greendew.ru` (до 17.03.2027).

`canonical`, `hreflang`, `sitemap.xml` и `robots.txt` уже рассчитаны на
`https://greendew.ru/`.
