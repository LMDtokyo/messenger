import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Frequently asked questions about Koto Messenger — privacy, security, and usage guide.",
};

const FAQ_SECTIONS = [
  {
    title: "Начало работы",
    items: [
      {
        q: "Как создать аккаунт в Koto?",
        a: "Koto не требует телефон или email. При регистрации генерируется BIP-39 seed-фраза из 12 слов — это ваш единственный ключ. Запишите её на бумаге и храните в безопасном месте.",
      },
      {
        q: "Что такое seed-фраза и зачем она нужна?",
        a: "Seed-фраза — это 12 случайных слов, из которых математически выводится ваш Ed25519-ключ. Она заменяет логин и пароль. Потеря фразы означает потерю аккаунта навсегда — восстановление невозможно.",
      },
      {
        q: "Как добавить контакт?",
        a: "Обменяйтесь fingerprint'ами (публичными ключами) через QR-код или текстом. Koto не использует адресные книги телефона и не загружает ваши контакты на сервер.",
      },
    ],
  },
  {
    title: "Безопасность и приватность",
    items: [
      {
        q: "Какое шифрование использует Koto?",
        a: "Личные чаты — Signal Protocol (Double Ratchet с X3DH). Групповые чаты — MLS (Messaging Layer Security). Звонки — SRTP с E2E-ключами. Все операции происходят на устройстве пользователя.",
      },
      {
        q: "Что такое Sealed Sender?",
        a: "Технология, при которой сервер не знает, кто отправил сообщение. Даже при полном захвате сервера невозможно определить автора сообщения.",
      },
      {
        q: "Что такое OHTTP Relay?",
        a: "Oblivious HTTP — протокол, при котором ваш IP-адрес скрыт от сервера Koto. Запросы проходят через промежуточный реле, который не видит содержимое, а сервер не видит IP.",
      },
      {
        q: "Что такое ZKP Anti-Spam?",
        a: "Zero-Knowledge Proof позволяет доказать, что вы — реальный пользователь, без раскрытия личности. Это защищает от спама без капчи и номеров телефонов.",
      },
    ],
  },
  {
    title: "Функциональность",
    items: [
      {
        q: "Есть ли исчезающие сообщения?",
        a: "Да. В каждом чате можно установить таймер: 30 секунд, 5 минут, 1 час или 24 часа. Сообщения удаляются на всех устройствах после истечения времени.",
      },
      {
        q: "Что такое Panic Button?",
        a: "Экстренная кнопка (Ctrl+Shift+X). Мгновенно очищает сессию, сообщения и ключи, затем перенаправляет на нейтральную страницу. Настраивается в Settings.",
      },
      {
        q: "Поддерживает ли Koto мультидевайс?",
        a: "Да. Перенос аккаунта на новое устройство происходит через QR-код с E2E-шифрованием. Seed-фраза остаётся единой точкой авторизации.",
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <h1 className="text-2xl font-bold text-text-primary mb-2">Help Center</h1>
      <p className="text-sm text-text-secondary mb-10">
        Ответы на частые вопросы о Koto Messenger
      </p>

      <div className="space-y-10">
        {FAQ_SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-sm font-semibold text-nova-cyan uppercase tracking-wider mb-4">
              {section.title}
            </h2>
            <div className="space-y-4">
              {section.items.map((item) => (
                <details
                  key={item.q}
                  className="group surface rounded overflow-hidden"
                >
                  <summary className="px-5 py-4 cursor-pointer text-sm font-medium text-text-primary hover:bg-nova-graphite/30 transition-colors list-none flex items-center justify-between">
                    {item.q}
                    <span className="text-text-disabled ml-4 shrink-0 group-open:rotate-45 transition-transform text-lg">+</span>
                  </summary>
                  <div className="px-5 pb-4">
                    <p className="text-sm text-text-secondary leading-relaxed">
                      {item.a}
                    </p>
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
