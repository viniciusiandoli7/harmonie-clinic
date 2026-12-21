/**
 * Modelos de mensagem do playbook comercial (Guia de atendimento T&C, Guia Botox,
 * Guia Laser CO2 Híbrido, Playbook Skin Renove e condição de quinta).
 *
 * Importados pela tela de WhatsApp só quando a Dra. ou a comercial pedirem;
 * um modelo com o mesmo título já salvo nunca é sobrescrito.
 *
 * Variáveis: [consultor] vira o primeiro nome de quem está logado; as demais
 * ([nome], [queixa], [horario1], [horario2], [data]) são preenchidas na hora de usar.
 * Valores seguem o playbook mais recente (consulta R$170, sinal R$85): confirmar com a Dra.
 */
export type PlaybookTemplate = { category: string; title: string; content: string };

export const PLAYBOOK_RULES = [
  "Uma pergunta por vez, e toda mensagem termina com uma pergunta.",
  "Não repetir pergunta que a paciente já respondeu. Não pedir foto.",
  "Primeiro a queixa, depois desejo, planejamento e só então valores.",
  "Perguntou o preço: não esconder. Dar a referência e explicar que o definitivo sai na avaliação.",
  "Não prometer resultado igual ao da foto e não inventar urgência ou vaga exclusiva.",
  "Melasma: não dizer que o laser CO2 trata. Quem avalia e indica é a Dra.",
  "Dúvida clínica (gestação, remédios, mancha que mudou): passar para a Dra.",
  "Sábado só com agenda confirmada pela Dra.",
];

export const PLAYBOOK_TEMPLATES: PlaybookTemplate[] = [
  // 1. Recepção
  {
    category: "1. Recepção",
    title: "Boas-vindas sem queixa",
    content:
      "Olá! Seja muito bem-vinda 🤎 Sou [consultor], da equipe da Dra. Mari, e será um prazer te atender! Me conta, o que você gostaria de melhorar neste momento?",
  },
  {
    category: "1. Recepção",
    title: "Boas-vindas anúncio de acne",
    content:
      "Olá! Seja muito bem-vinda 🤎 Sou [consultor], da equipe da Dra. Mari, e será um prazer te atender! Me conta, o que mais te incomoda hoje: as marcas da acne ou as espinhas que ainda aparecem?",
  },
  {
    category: "1. Recepção",
    title: "Boas-vindas manchas",
    content:
      "Olá! Seja muito bem-vinda 🤎 Sou [consultor], da equipe da Dra. Mari, e será um prazer te atender! Me conta, onde as manchas mais te incomodam e há quanto tempo?",
  },
  // 2. Investigação
  {
    category: "2. Investigação",
    title: "Queixa principal",
    content: "Prazer, [nome]! Me conta, o que mais te incomoda nessa região hoje?",
  },
  {
    category: "2. Investigação",
    title: "Tempo da queixa",
    content: "E há quanto tempo isso te incomoda?",
  },
  {
    category: "2. Investigação",
    title: "Tratamentos anteriores",
    content: "Você já fez algum tratamento para melhorar isso?",
  },
  // 3. Conexão
  {
    category: "3. Conexão",
    title: "Identificação com a queixa",
    content:
      "Entendo, [nome]! Essa é uma queixa que recebemos com frequência por aqui. Muitas pacientes desejam melhorar essa região, mas têm receio de perder a naturalidade. É isso que você sente também?",
  },
  {
    category: "3. Conexão",
    title: "Cicatriz de acne",
    content: "Entendo, [nome]. O que mais te incomoda: os furinhos mais profundos ou a textura irregular?",
  },
  {
    category: "3. Conexão",
    title: "Pálpebras",
    content:
      "Entendi, [nome]. No seu caso, o que mais te incomoda nas pálpebras: aquele peso e cansaço no olhar, a pele mais fininha e enrugada ou a flacidez?",
  },
  // 4. Resultados reais
  {
    category: "4. Resultados reais",
    title: "Antes e depois parecido",
    content:
      "Olha esse resultado de uma paciente nossa que tinha uma queixa muito parecida com a sua! 🤎 Cada pele responde de um jeito, mas conseguimos valorizar os traços dela sem perder a naturalidade. É mais ou menos esse tipo de melhora que você gostaria de conquistar?",
  },
  {
    category: "4. Resultados reais",
    title: "Rosto cansado e bigode chinês",
    content:
      "Olha esse antes e depois! Essa paciente também se incomodava com o aspecto de cansaço e os sulcos mais marcados. Com um planejamento facial, suavizamos essas características e trouxemos uma aparência mais descansada, preservando a identidade dela. É essa sensação de rosto mais leve que você busca?",
  },
  {
    category: "4. Resultados reais",
    title: "Skin Renove qualidade da pele",
    content:
      "Quero te mostrar esse resultado de uma paciente que também desejava melhorar a qualidade da pele! 🤎 O Skin Renove cuida da pele de maneira completa, buscando uma aparência mais uniforme, saudável e rejuvenescida. Você também gostaria de perceber esse tipo de melhora na sua pele?",
  },
  {
    category: "4. Resultados reais",
    title: "Flacidez e bioestimuladores",
    content:
      "Olha a evolução dessa paciente! Ela também se incomodava com a perda de firmeza. Os bioestimuladores estimulam a produção de colágeno aos poucos, melhorando a firmeza e a qualidade da pele. É esse tipo de melhora, mais progressiva e natural, que você procura?",
  },
  // 5. Consulta e agendamento
  {
    category: "5. Consulta e agendamento",
    title: "Apresentar a avaliação",
    content:
      "Por isso, antes de indicar qualquer procedimento, a Dra. Mari faz uma avaliação presencial bem detalhada 🤎 Ela analisa suas características, a qualidade da pele e o que realmente precisa ser tratado, e faz fotos para montar seu planejamento e acompanhar sua evolução. Você costuma ter mais disponibilidade durante a semana ou aos sábados?",
  },
  {
    category: "5. Consulta e agendamento",
    title: "Duas opções de horário",
    content: "Perfeito! O que fica melhor pra você: [horario1] ou [horario2]?",
  },
  {
    category: "5. Consulta e agendamento",
    title: "Avaliação de quinta sem custo",
    content:
      "Que ótimo! Para pacientes novas, a Dra. abre uma agenda às quintas, das 16h às 20h, com a avaliação sem custo 🤎 Tenho [horario1] ou [horario2], dia [data]. Qual prefere?",
  },
  {
    category: "5. Consulta e agendamento",
    title: "Avaliação em outro dia com sinal",
    content:
      "A avaliação fica em R$170: você deixa R$85 no Pix para reservar, e os outros R$85 não são cobrados se você fechar um tratamento no dia. Posso te enviar a chave para garantir seu horário?",
  },
  // 6. Valores
  {
    category: "6. Valores",
    title: "Preenchimento",
    content:
      "Para você ter uma referência, nossos preenchimentos começam em R$1.250 por 1 ml 🤎 Conforme a quantidade indicada aumenta, os valores ficam progressivamente mais vantajosos, podendo chegar a R$650 por ml em determinados planejamentos. A quantidade certa a Dra. define na avaliação. É esse tipo de resultado mais natural que você procura?",
  },
  {
    category: "6. Valores",
    title: "Skin Renove e Laser CO2",
    content:
      "Como o Skin Renove é personalizado, o valor depende do que a sua pele precisa. Para você ter uma referência, o protocolo com laser CO2 é a partir de R$1.600 ou 6x de R$266. Na avaliação a Dra. te passa o valor certinho. Quer que eu veja um horário pra você?",
  },
  {
    category: "6. Valores",
    title: "Botox planos",
    content:
      "Temos três formas de cuidar com o Botox 🤎\n• 1 aplicação: 4x de R$312,50 ou R$1.125 à vista (anestésico, fotos e retorno em cerca de 15 dias).\n• 2 aplicações: 12x de R$205 ou R$2.214 à vista, com peeling incluso.\n• Plano anual: 12x de R$299 ou R$3.229,20 à vista, com 3 aplicações e 3 peelings.\nPara você faz mais sentido começar com uma aplicação ou já deixar seu cuidado organizado ao longo do ano?",
  },
  {
    category: "6. Valores",
    title: "Botox plano anual",
    content:
      "Se você já sabe que gosta de se cuidar e não quer esperar as linhas voltarem a te incomodar, vale conhecer o nosso Plano Anual: 3 aplicações e 3 peelings ao longo do ano, com anestésico, fotos e retorno após cada aplicação. Assim a Dra. Mari acompanha sua expressão e também a qualidade da sua pele. Faz sentido pra você?",
  },
  // 7. Objeções
  {
    category: "7. Objeções",
    title: "Tá caro",
    content:
      "Entendo, [nome]. Além da sessão, tem o anestésico, o biorregenerador na finalização e o acompanhamento na recuperação. E dá para parcelar. O que pesa mais pra você, o valor total ou a parcela?",
  },
  {
    category: "7. Objeções",
    title: "Vou pensar",
    content: "Claro! Só pra eu te ajudar: ficou alguma dúvida sobre o tratamento, o valor ou o horário?",
  },
  {
    category: "7. Objeções",
    title: "Não tenho tempo",
    content: "Qual período é mais tranquilo pra você: manhã ou tarde?",
  },
  {
    category: "7. Objeções",
    title: "Por que pagar a avaliação",
    content:
      "Ela é a parte mais importante: a Dra. analisa sua pele de perto e monta o seu plano. E se você fechar um tratamento no dia, não paga o restante. Quer que eu veja um horário pra você?",
  },
  {
    category: "7. Objeções",
    title: "Dói? Como é a recuperação",
    content:
      "Usamos anestésico manipulado e acompanhamos toda a sua recuperação. O que esperar no seu caso, a Dra. explica na avaliação. Quer agendar para tirar essas dúvidas com ela?",
  },
  // 8. Retomada
  {
    category: "8. Retomada",
    title: "Paciente que sumiu",
    content:
      "Oi, [nome]! Aqui é [consultor], da equipe da Dra. Mariana. Você comentou comigo sobre [queixa], e voltei porque a Dra. abriu uma agenda de avaliações sem custo para pacientes novas, às quintas, das 16h às 20h. Tenho [horario1] ou [horario2] na quinta, dia [data]. Qual fica melhor? 🤎",
  },
];
