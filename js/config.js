// Projeto Supabase "servicosja" (conta GitHub Jean633, organização ServicosJa, plano Free, São Paulo), criado em 16/12/2026.
// A chave publicável foi feita para ficar no navegador: quem protege os dados é a RLS de supabase/schema.sql.
// A chave secreta do projeto NUNCA entra aqui nem em arquivo do app.
export const SUPABASE_URL = 'https://ymrclprbxpkukfzuohas.supabase.co';
// Pix de planos, oferta, notificação e anúncio pela função "cobranca" (supabase/functions/cobranca). Liga só depois da conta de recebimento no
// Mercado Pago e dos segredos da função; desligado, a tela de planos diz que a cobrança ainda não está ligada.
export const COBRANCA_LIGADA = false;
// "Esqueci a senha" (link na tela de entrar e a rota #esqueci). Liga só depois de configurar no Supabase o e-mail de envio (Authentication > Emails >
// SMTP Settings) e o endereço de volta (URL Configuration > Redirect URLs); sem isso a pessoa pede e nada chega.
export const SENHA_POR_EMAIL = false;
export const SUPABASE_CHAVE = 'sb_publishable_0kcWcyRhM7itRiMv9z56rw_wrSEP_lR';
