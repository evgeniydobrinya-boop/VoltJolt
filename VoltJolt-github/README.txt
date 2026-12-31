VoltJolt, исходники (Tauri 2)

Что где:
  src/main.rs      окно и адрес, который открывается
  src/style.css    стиль: цвета в самом верху
  src/logo.js      подмена лого
  src/extras.js    приветствие, снег, звук уведомлений
  src/core.js      настройки, звуки, анимации кнопок
  src/theme.js     панель оформления: темы, фон, шрифт, значок
  capabilities/    разрешение сайту менять значок окна
  src/social.js    ответы с цитатой и анимации
  src/fx.js        супер-лайк, предпросмотр ссылок, анимации меню и профиля
  src/tools.js     избранное, фильтр, заметки, фразы, трей
  icons/           иконка
  tauri.conf.json  название и версия

Сборка на Windows:
  1. Поставить Visual Studio Build Tools (галка "Разработка классических приложений на C++").
  2. Поставить Rust с rustup.rs.
  3. В этой папке: cargo run          (запуск)
                   cargo build --release   (exe в target\release)
