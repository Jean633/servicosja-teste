// Conta de verdade (Supabase Auth + tabela perfis) e o cliente do banco usado pelo app inteiro.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';
import { planoVale } from './logica.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_CHAVE);

// Mensagens do Supabase (em inglês) para a pessoa entender o que fazer.
export function traduz(err) {
  const m = String(err?.message || err || '').toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou senha errados.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Este e-mail já tem conta. Toque em "Já tenho conta" e entre.';
  if (m.includes('password') && (m.includes('6') || m.includes('short') || m.includes('weak'))) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('invalid') && m.includes('email')) return 'Confira o e-mail: parece que tem algo errado.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  if (m.includes('row-level security') || m.includes('violates')) return 'Você não tem permissão para isso.';
  if (m.includes('fetch') || m.includes('network')) return 'Sem internet agora. Confira a conexão e tente de novo.';
  return 'Não deu certo agora. Tente de novo em instantes.';
}

// Colunas públicas do perfil (o telefone fica fechado no banco). O whatsapp nasce no supabase/fase2-17-12.sql.
const COLUNAS = 'id,nome,bairro,papel,oficio,cat,a_partir,garantia_dias,foto_url,plano,plano_ate';
// false = o supabase/fase2-17-12.sql ainda não rodou (sem a coluna whatsapp nem agenda.orcamento).
export let bancoFase2 = true;
// shortcut: lê sem o whatsapp enquanto o fase2-17-12.sql não rodou (coluna ausente = erro 42703); depois do SQL pode sair.
export async function lerPerfis(filtro = q => q) {
  let r = await filtro(sb.from('perfis').select(bancoFase2 ? COLUNAS + ',whatsapp' : COLUNAS));
  if (r.error?.code === '42703' && bancoFase2) { bancoFase2 = false; r = await filtro(sb.from('perfis').select(COLUNAS)); }
  return r;
}

// Pessoa já logada neste aparelho (a sessão fica guardada pelo próprio Supabase). null = ninguém.
export async function quemEsta() {
  const { data } = await sb.auth.getSession();
  const u = data.session?.user; if (!u) return null;
  const { data: p, error } = await lerPerfis(q => q.eq('id', u.id).maybeSingle());
  if (error || !p) return { semPerfil: true, id: u.id, email: u.email };
  return { ...p, plano: planoVale(p), email: u.email }; // plano vencido conta como Grátis
}

// Só os campos que a pessoa pode escrever; plano e validade só mudam pelo servidor.
const camposPerfil = d => {
  const prof = d.papel === 'profissional';
  return { nome: d.nome, bairro: d.bairro, papel: prof ? 'profissional' : 'cliente',
    // dados de profissional ficam guardados mesmo no modo cliente (voltar a profissional não pede de novo)
    oficio: d.oficio || null, cat: d.cat || null,
    a_partir: d.a_partir !== '' && d.a_partir != null ? Number(d.a_partir) : null,
    ...(bancoFase2 && d.whatsapp !== undefined && { whatsapp: d.whatsapp || null }) };
};

export async function criarConta(d) {
  let { data, error } = await sb.auth.signUp({ email: d.email, password: d.senha });
  if (error) return { erro: traduz(error) };
  if (!data.session) return { erro: 'Conta criada. Abra o e-mail que mandamos para confirmar e depois entre.' };
  const r = await sb.from('perfis').insert({ id: data.user.id, ...camposPerfil(d) });
  if (r.error) return { erro: traduz(r.error) };
  return { usuario: await quemEsta() };
}

export async function entrar({ email, senha }) {
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: traduz(error) };
  return { usuario: await quemEsta() };
}

// Conta que entrou mas ainda não tem perfil (cadastro interrompido): cria o perfil agora.
export async function completarPerfil(id, d) {
  const r = await sb.from('perfis').insert({ id, ...camposPerfil(d) });
  return r.error ? traduz(r.error) : null;
}

export async function salvarPerfil(id, d) {
  const { error } = await sb.from('perfis').update(camposPerfil(d)).eq('id', id);
  return error ? traduz(error) : null;
}

export async function sair() { await sb.auth.signOut(); }

export async function mudarPapel(id, papel) {
  const { error } = await sb.from('perfis').update({ papel }).eq('id', id);
  return error ? traduz(error) : null;
}
