import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  FileBarChart2,
  Flag,
  HelpCircle,
  Play,
  RotateCw,
  ShieldAlert,
  StepForward,
  Users,
} from 'lucide-react';

interface RuleTopic {
  number: number;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  steps: string[];
  example: string;
}

const RULE_TOPICS: RuleTopic[] = [
  {
    number: 1,
    title: 'Objetivo da Roleta da Verdade',
    subtitle: 'Comunhão, estudo bíblico e edificação mútua dos casais',
    icon: Compass,
    steps: [
      'Fortalecer o conhecimento das Escrituras de forma leve, participativa e acolhedora durante as reuniões do GP Aliança com Deus.',
      'Incentivar o diálogo saudável entre marido e esposa à luz da Palavra, sem expor ou constranger participantes.',
      'A pontuação é opcional e educativa — a exibição de ranking público só ocorre se o Guia autorizar expressamente nas Configurações.',
    ],
    example:
      'Exemplo prático: em uma reunião quinzenal, o Guia realiza 6 a 8 perguntas rápidas após o estudo bíblico para fixar o tema da noite.',
  },
  {
    number: 2,
    title: 'Como iniciar uma atividade',
    subtitle: 'Um clique a partir da tela principal com configurações salvas',
    icon: Play,
    steps: [
      'Abra a aba Roleta da Verdade — a roleta já aparece em destaque, pronta para uso.',
      'Selecione, se desejar, a reunião vinculada ou um modo especial (Tradicional, Leitura 365, Desafio entre Equipes ou Desafios Especiais).',
      'Clique diretamente em GIRAR ROLETA: o sistema inicia automaticamente uma nova rodada usando os casais, categorias e regras salvos nas Configurações.',
    ],
    example:
      'Exemplo prático: basta clicar em GIRAR ROLETA assim que o grupo se reunir, sem precisar preencher formulários longos antes de jogar.',
  },
  {
    number: 3,
    title: 'Como girar a roleta',
    subtitle: 'Sorteio visual transparente de categorias bíblicas',
    icon: RotateCw,
    steps: [
      'Acione o botão dourado GIRAR ROLETA abaixo do disco central.',
      'A roleta realiza um giro suave e desacelera até o ponteiro superior indicar exatamente a categoria sorteada.',
      'Uma pergunta inédita da categoria sorteada (respeitando a política de repetição) é exibida automaticamente no painel em evidência.',
    ],
    example:
      'Exemplo prático: o ponteiro para em "Vida cotidiana à luz da Palavra" e exibe imediatamente a questão e a dificuldade.',
  },
  {
    number: 4,
    title: 'Como selecionar o casal participante',
    subtitle: 'Cadastro único e ordem justa de participação',
    icon: Users,
    steps: [
      'Os casais vêm diretamente do Cadastro de Membros oficial — nunca é necessário recadastrar participantes.',
      'O sistema alterna o casal da vez conforme a configuração escolhida: ordem sequencial ou sorteio equilibrado.',
      'Caso outro casal vá responder naquela vez, o Guia pode trocar o casal ativo diretamente no cabeçalho da rodada antes de registrar o resultado.',
    ],
    example:
      'Exemplo prático: se o casal sorteado ainda está chegando, o Guia seleciona o próximo casal presente e registra a vez dele normalmente.',
  },
  {
    number: 5,
    title: 'Como responder à pergunta',
    subtitle: 'Diálogo em casal com tempo opcional e dicas',
    icon: HelpCircle,
    steps: [
      'Leia a pergunta em voz alta para o grupo. Se o modo Apresentação estiver ativo, todos acompanham na TV ou projetor.',
      'Quando o cronômetro estiver habilitado, o casal conversa durante o tempo definido; caso contrário, responde sem pressão de relógio.',
      'Se a questão possuir dica ou alternativas, o Guia pode liberá-las ou usar o recurso Passa / Repassa quando aplicável.',
    ],
    example:
      'Exemplo prático: o casal discute por alguns segundos, compartilha sua resposta com o grupo e abre espaço para a reflexão bíblica.',
  },
  {
    number: 6,
    title: 'Como revelar a resposta e o fundamento bíblico',
    subtitle: 'Validação segura nas Escrituras (ARA)',
    icon: Eye,
    steps: [
      'Após a resposta do casal, clique em "Revelar Resposta e Fundamento Bíblico".',
      'A resposta esperada e a referência bíblica ficam visíveis para conferência de todo o grupo.',
      'Clique em "Ler na Bíblia (ARA)" para abrir o capítulo e versículo exatos diretamente na Bíblia Sagrada do sistema.',
    ],
    example:
      'Exemplo prático: ao revelar Efésios 5.25, o Guia abre a passagem na Bíblia ARA para ler o contexto completo com os casais.',
  },
  {
    number: 7,
    title: 'Como registrar o resultado',
    subtitle: 'Avaliação educativa, clara e sem constrangimento',
    icon: CheckCircle2,
    steps: [
      'Com a resposta revelada, registre o desfecho da participação: Acerto, Precisou complementar, Não acertou ou Pular.',
      'Quando a pontuação estiver ligada, os pontos são somados automaticamente; quando desligada, apenas a participação educativa é registrada.',
      'Cada registro é salvo automaticamente na memória local, protegendo a rodada contra quedas ou fechamento acidental do navegador.',
    ],
    example:
      'Exemplo prático: se o casal acertou a ideia principal mas esqueceu o livro bíblico, o Guia pode marcar "Precisou complementar".',
  },
  {
    number: 8,
    title: 'Como corrigir erros (CORRIGIR RODADA)',
    subtitle: 'Auditoria transparente exclusiva do Guia / Administrador',
    icon: ShieldAlert,
    steps: [
      'Enganos acontecem: casal errado selecionado, resultado lançado incorretamente, pergunta fora do tema ou participação esquecida.',
      'Somente o Guia/Administrador autenticado acessa o painel CORRIGIR RODADA — tanto durante a atividade ao vivo quanto depois, na aba Relatórios.',
      'Todas as 10 ações (trocar casal, corrigir resultado/pontos, editar pergunta/referência, anular ou restaurar pergunta/rodada, reabrir encerrada, registrar esquecida, reordenar participantes e recuperar rodada) exigem justificativa obrigatória e geram registro imutável na Auditoria.',
    ],
    example:
      'Exemplo prático: se o Guia registrou "Não acertou" por engano, abre Corrigir Rodada, informa o motivo ("Resposta confirmada na conferência bíblica") e clica em CORRIGIR — todos os totais são recalculados sem duplicação.',
  },
  {
    number: 9,
    title: 'Como avançar para a próxima rodada',
    subtitle: 'Ritmo fluido de pergunta em pergunta',
    icon: StepForward,
    steps: [
      'Depois de registrar o resultado da pergunta atual, clique em "Próxima Rodada".',
      'O sistema avança automaticamente para o próximo casal na fila e prepara a roleta para o próximo giro.',
      'Ao atingir o número de perguntas planejado para a reunião, você pode encerrar a atividade ou continuar com perguntas extras se o grupo desejar.',
    ],
    example:
      'Exemplo prático: após registrar o turno 3 de 8, clicar em "Próxima Rodada" já destaca o casal 4 e libera o botão GIRAR ROLETA.',
  },
  {
    number: 10,
    title: 'Como encerrar a atividade',
    subtitle: 'Fechamento organizado com salvamento definitivo',
    icon: Flag,
    steps: [
      'Clique em "Encerrar Atividade" nos controles discretos da tela principal ao concluir as perguntas da reunião.',
      'O sistema consolida a participação no Histórico, atualiza o Registro Anual e sincroniza os indicadores no Painel do Guia.',
      'A tela de encerramento segue o modelo configurado (resumo educativo, celebração ou apenas registro silencioso) e permite exportar o PDF da reunião.',
    ],
    example:
      'Exemplo prático: ao encerrar, o Guia vê quantos casais participaram e quais temas bíblicos foram mais estudados naquela noite.',
  },
  {
    number: 11,
    title: 'Como consultar relatórios individuais e anuais',
    subtitle: 'Acompanhamento pastoral por período e por ano civil',
    icon: FileBarChart2,
    steps: [
      'Acesse a aba Relatórios dentro da Roleta da Verdade para consultar o Relatório Individual por Casal (por Mês, Trimestre ou Ano), com comparativo do período anterior, impressão e exportação em PDF.',
      'Na subaba Registro Geral Anual, escolha o ano desejado: os dados nunca se misturam entre anos, e o Relatório Anual completo reúne as 9 seções oficiais mais as observações editáveis do Guia.',
      'No Painel do Guia, o dashboard integrado acompanha em tempo real a frequência nas reuniões separadamente da participação na Roleta da Verdade.',
    ],
    example:
      'Exemplo prático: no final do trimestre, o Guia filtra por Trimestre para acompanhar discretamente quais casais têm participado menos e planejar visitas pastorais.',
  },
];

export const RoletaRulesPanel: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#d9b24c]/40 bg-[#d9b24c]/15 text-[#f5dc8e]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#d9b24c]">
                Guia Oficial de Utilização
              </p>
              <h2 className="mt-0.5 text-xl font-black text-[#f7f2e7]">
                Regras e Manual Prático da Roleta da Verdade
              </h2>
              <p className="mt-1 text-sm text-[#c8bda6]">
                Passo a passo objetivo com exemplos práticos para conduzir a dinâmica nas reuniões do GP Aliança com Deus com organização, acolhimento e segurança.
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] px-4 py-2.5 text-left sm:text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#9d9078]">
              Conteúdo do Manual
            </p>
            <p className="text-lg font-black text-[#f5dc8e] tabular-nums">11 tópicos</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {RULE_TOPICS.map((topic) => {
          const Icon = topic.icon;
          return (
            <article
              key={topic.number}
              className="flex flex-col justify-between rounded-2xl border border-[#2c2416] bg-[#14110b] p-5 transition hover:border-[#4a3a14]"
            >
              <div>
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#4a3a14] bg-[#1c170d] text-[#d9b24c]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#d9b24c] tabular-nums">
                      Passo {String(topic.number).padStart(2, '0')}
                    </p>
                    <h3 className="mt-0.5 text-base font-extrabold text-[#f7f2e7]">
                      {topic.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#a89b84]">{topic.subtitle}</p>
                  </div>
                </div>

                <ol className="mt-4 space-y-2 text-sm leading-relaxed text-[#e6decb]">
                  {topic.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#231d11] text-[11px] font-black text-[#f5dc8e] tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-4 rounded-xl border border-[#3a2e14] bg-[#0e0c08] px-3.5 py-2.5 text-xs leading-relaxed text-[#d9c9a3]">
                {topic.example}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
