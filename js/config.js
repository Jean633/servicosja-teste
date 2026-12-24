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
// Story: quem viu, curtiu e comentou, só para quem postou (supabase/fase8-stories-parceira-24-12.sql). Liga só junto com o texto novo da Privacidade
// (termos/), porque passa a guardar com o nome quem viu; desligado, nenhuma visualização é gravada e o coração e a lista não aparecem.
export const QUEM_VIU_STORY = false;
// Aviso no celular com o app fechado (tela Configurações > Avisos no celular). Liga só depois de criar o par de chaves e publicar a função "aviso":
// passo a passo em supabase/functions/aviso/LEIA-ME.md. Aqui entra só a chave pública; a privada nunca sai do Supabase.
export const AVISO_NO_CELULAR = false;
export const CHAVE_PUBLICA_DO_AVISO = '';
export const SUPABASE_CHAVE = 'sb_publishable_0kcWcyRhM7itRiMv9z56rw_wrSEP_lR';
