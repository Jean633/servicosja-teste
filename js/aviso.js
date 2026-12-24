// Aviso no celular com o app fechado (item 55). Quem mostra é o sw.js; quem manda é a função "aviso" (supabase/functions/aviso).
import { AVISO_NO_CELULAR, CHAVE_PUBLICA_DO_AVISO } from './config.js';
import { sb } from './conta.js';

const consegue = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const naTelaInicial = matchMedia('(display-mode: standalone)').matches;
const inscricao = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
const gravar = async ins => { const { keys } = ins.toJSON(); const { error } = await sb.rpc('ligar_aviso', { p_endpoint: ins.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth }); if (error) throw error; };

// 'ligado', 'desligado', 'negado', 'iphone' (falta pôr na tela inicial) ou 'sem' (este navegador não recebe).
export async function estadoDoAviso() {
  if (!consegue) return iphone && !naTelaInicial ? 'iphone' : 'sem';
  if (Notification.permission === 'denied') return 'negado';
  return Notification.permission === 'granted' && await inscricao() ? 'ligado' : 'desligado';
}
// Só é chamada no toque em "Ligar avisos": é aqui que o celular pede a permissão.
export async function ligarAviso() {
  if (await Notification.requestPermission() !== 'granted') return;
  await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
  await (await reg.pushManager.getSubscription())?.unsubscribe(); // uma inscrição feita com outra chave não serve
  const chave = Uint8Array.from(atob(CHAVE_PUBLICA_DO_AVISO.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const ins = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  try { await gravar(ins); } catch (e) { await ins.unsubscribe(); throw e; } // sem o banco saber, não ficaria ligado de verdade
}
// Também ao sair da conta: o aviso de uma pessoa não pode tocar no aparelho depois que ela saiu.
export async function desligarAviso() {
  const ins = consegue && await inscricao(); if (!ins) return;
  await sb.rpc('desligar_aviso', { p_endpoint: ins.endpoint }); await ins.unsubscribe();
}
// O navegador pode trocar o endereço do aparelho sozinho: ao abrir o app, o banco recebe o de agora.
export async function renovarAviso() { if (AVISO_NO_CELULAR && await estadoDoAviso() === 'ligado') await gravar(await inscricao()); }
// Pede ao servidor para avisar quem recebeu. Não espera nem reclama: a mensagem já foi.
export function avisarNoCelular(tipo, id) { if (AVISO_NO_CELULAR && id) sb.functions.invoke('aviso', { body: { tipo, id } }); }
// Tocou no aviso com o app já aberto: vai para a tela dele.
export function ouvirAviso(abrir) { if (AVISO_NO_CELULAR && consegue) navigator.serviceWorker.addEventListener('message', e => { if (/^#[\w/-]+$/.test(e.data?.rota)) abrir(e.data.rota); }); }
