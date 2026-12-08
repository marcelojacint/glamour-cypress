import { emailUnico } from '../support/utils'

const nome = 'Cliente Cypress'
const senha = 'Teste1234'

describe('Cadastro de cliente', () => {
  context('Dados válidos', () => {
    it('CT01 - deve cadastrar o cliente e entrar logado na loja', () => {
      cy.registrar(nome, emailUnico(), senha)

      cy.location('pathname').should('eq', '/')
      cy.get('[data-cy="menu-conta"]').should('be.visible')
    })
  })

  context('Dados inválidos', () => {
    it('CT02 - deve recusar senha e confirmação diferentes', () => {
      cy.registrar(nome, emailUnico(), 'Teste1234', 'Teste9999')

      cy.get('[data-cy="alerta-erro"]').should('contain.text', 'As senhas não coincidem.')
      cy.location('pathname').should('eq', '/conta/registrar')
      cy.get('[data-cy="menu-conta"]').should('not.exist')
    })

    it('CT03 - deve recusar senha sem número e não criar a conta', () => {
      const email = emailUnico()

      cy.registrar(nome, email, 'abcdefgh')

      cy.location('pathname').should('eq', '/conta/registrar')
      // Hoje a mensagem vem do Identity em inglês ("at least one digit"); a regra aceita a tradução futura
      cy.get('[data-cy="alerta-erro"]').should('be.visible').invoke('text').should('match', /digit|número/i)
      cy.get('[data-cy="menu-conta"]').should('not.exist')

      // Se a conta tivesse sido criada, este segundo cadastro falharia por e-mail repetido
      cy.registrar(nome, email, senha)
      cy.location('pathname').should('eq', '/')
      cy.get('[data-cy="menu-conta"]').should('be.visible')
    })

    it('CT12 - deve bloquear senha com menos de 8 caracteres', () => {
      // 7 caracteres, com número: só o tamanho está errado
      const curta = 'Teste12'

      cy.visit('/conta/registrar')
      // No navegador, o minlength já barra a senha curta antes do envio
      cy.get('[data-cy="registrar-senha"]').should('have.attr', 'minlength', '8')

      // Tira o minlength para provar que o servidor também recusa, sem depender só do HTML
      cy.get('[data-cy="registrar-senha"]').invoke('removeAttr', 'minlength')
      cy.get('[data-cy="registrar-nome"]').type(nome)
      cy.get('[data-cy="registrar-email"]').type(emailUnico())
      cy.get('[data-cy="registrar-senha"]').type(curta, { log: false })
      cy.get('[data-cy="registrar-confirmacao"]').type(curta, { log: false })
      cy.get('[data-cy="registrar-enviar"]').click()

      cy.location('pathname').should('eq', '/conta/registrar')
      // Mensagem do Identity em inglês hoje (ver B01); a regra aceita a tradução futura
      cy.get('[data-cy="alerta-erro"]').should('be.visible').invoke('text').should('match', /at least 8|8 caracteres/i)
      cy.get('[data-cy="menu-conta"]').should('not.exist')
    })

    it('CT13 - deve recusar e-mail já cadastrado', () => {
      const email = emailUnico('repetido')

      cy.registrar(nome, email, senha)
      cy.location('pathname').should('eq', '/')
      cy.clearCookies()

      cy.registrar('Outro Cliente', email, senha)

      cy.location('pathname').should('eq', '/conta/registrar')
      // Hoje a mensagem vem do Identity em inglês (ver B01); a regra aceita a tradução futura
      cy.get('[data-cy="alerta-erro"]').should('be.visible').invoke('text').should('match', /already taken|já (está )?(cadastrado|em uso)/i)
      cy.get('[data-cy="menu-conta"]').should('not.exist')
    })
  })

  context('Conta criada', () => {
    it('CT14 - deve mostrar no perfil os dados do cadastro e permitir alterar o nome', () => {
      const email = emailUnico('perfil')

      cy.registrar(nome, email, senha)
      cy.get('[data-cy="menu-conta"]').click()

      cy.location('pathname').should('eq', '/conta/perfil')
      cy.get('input[name="nome"]').should('have.value', nome)
      cy.contains(email).should('be.visible')

      cy.get('input[name="nome"]').clear().type('Cliente Renomeado')
      cy.get('form[action="/conta/perfil"]').find('button[type="submit"]').click()

      cy.contains('Perfil atualizado.').should('be.visible')
      cy.get('input[name="nome"]').should('have.value', 'Cliente Renomeado')
    })

    it('CT15 - deve sair da conta pelo botão Sair', () => {
      cy.registrar(nome, emailUnico('sair'), senha)
      cy.get('[data-cy="menu-conta"]').should('be.visible')

      // O cabeçalho tem um Sair no menu desktop e outro no mobile; clica no que está na tela
      cy.get('form[action="/conta/logout"] button').filter(':visible').click()

      cy.location('pathname').should('eq', '/')
      cy.get('[data-cy="menu-conta"]').should('not.exist')
      cy.get('a[href="/conta/login"]').filter(':visible').should('have.length.at.least', 1)

      // Sem a sessão, a área do cliente volta a exigir login
      cy.visit('/conta/perfil')
      cy.location('pathname').should('eq', '/conta/login')
    })
  })
})

describe('Login de cliente', () => {
  let email

  before(() => {
    email = emailUnico('login')
    cy.registrar('Cliente Login', email, senha)
    cy.location('pathname').should('eq', '/')
    // O cadastro já deixa o cliente logado; o login precisa começar deslogado
    cy.clearCookies()
  })

  context('Credenciais válidas', () => {
    it('CT04 - deve entrar e voltar para a página inicial', () => {
      cy.login(email, senha)

      cy.location('pathname').should('eq', '/')
      cy.get('[data-cy="menu-conta"]').should('be.visible')
    })
  })

  context('Credenciais inválidas', () => {
    it('CT05 - deve recusar senha errada', () => {
      cy.login(email, 'SenhaErrada1')

      cy.get('[data-cy="alerta-erro"]').should('contain.text', 'E-mail ou senha inválidos.')
      cy.location('pathname').should('eq', '/conta/login')
      cy.get('[data-cy="menu-conta"]').should('not.exist')
    })
  })

  context('Área restrita', () => {
    it('CT16 - deve pedir login na área do cliente e voltar para ela depois de entrar', () => {
      cy.visit('/conta/perfil')

      cy.location('pathname').should('eq', '/conta/login')
      cy.location('search').should('match', /returnUrl=%2Fconta%2Fperfil/i)

      // Preenche na própria tela de login, sem cy.login(), para manter o returnUrl da URL
      cy.get('[data-cy="login-email"]').type(email)
      cy.get('[data-cy="login-senha"]').type(senha, { log: false })
      cy.get('[data-cy="login-entrar"]').click()

      cy.location('pathname').should('eq', '/conta/perfil')
      cy.contains(email).should('be.visible')
    })
  })
})
