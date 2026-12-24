// Recebe o aviso com o app fechado (item 55). Só é instalado quando a pessoa toca em "Ligar avisos"; não guarda página nenhuma.
// O texto vem trancado da função "aviso" (supabase/functions/aviso) e só este aparelho abre.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('push', e => {
  const { titulo = 'ServiçosJá', corpo = 'Você tem novidade.', rota = '#notificacoes', grupo } = e.data?.json() ?? {};
  e.waitUntil(self.registration.showNotification(titulo, { body: corpo, icon: 'img/icone-celular.png', badge: 'img/marca-branca.png', lang: 'pt-BR',
    data: { rota }, ...(grupo && { tag: grupo, renotify: true }) })); // a conversa que já avisou toca de novo, sem empilhar
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { rota } = e.notification.data, app = self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(janelas => {
    const aberta = janelas.find(j => j.url.startsWith(app));
    if (!aberta) return self.clients.openWindow(app + rota);
    aberta.postMessage({ rota }); return aberta.focus();
  }));
});
