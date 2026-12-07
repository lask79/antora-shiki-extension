'use strict'
/* eslint-env mocha */

const chai = require('chai')
const dirtyChai = require('dirty-chai')
const expect = chai.expect

chai.use(dirtyChai)

const { createHighlighter } = require('../lib/shiki/highlighter-factory')
const ShikiSyntaxHighlighter = require('../lib/shiki/ShikiSyntaxHighlighter')

describe('createHighlighter', () => {
  let warnings
  const logger = {
    info: () => {},
    warn: (msg) => warnings.push(msg),
    error: () => {},
    debug: () => {},
  }
  const playbook = { dir: __dirname }

  const createConfig = (config) => ({
    registerLanguages: [],
    theme: 'nord',
    themes: [],
    ...config,
  })

  beforeEach(() => {
    warnings = []
  })

  it('should skip languages that are not bundled with shiki instead of crashing', async () => {
    // regression test for https://github.com/lask79/antora-shiki-extension/issues/4
    const highlighter = await createHighlighter({
      logger,
      playbook,
      config: createConfig({ languages: ['qml', 'java'] }),
    })

    expect(highlighter.getLoadedLanguages()).to.include('java')
    expect(highlighter.getLoadedLanguages()).to.not.include('qml')
    expect(warnings.join()).to.contain("Skipping unknown language 'qml'")
  })

  it('should keep languages referenced by alias', async () => {
    const highlighter = await createHighlighter({
      logger,
      playbook,
      config: createConfig({ languages: ['js', 'shell', 'zsh', 'console'] }),
    })

    expect(highlighter.getLoadedLanguages()).to.include.members(['js', 'shell', 'zsh', 'console'])
    expect(warnings).to.be.empty()
  })

  it('should skip languages that are registered via register_languages', async () => {
    const highlighter = await createHighlighter({
      logger,
      playbook,
      config: createConfig({
        languages: ['myxml', 'java'],
        registerLanguages: [
          { id: 'myxml', scopeName: 'text.xml', grammarPath: 'additional-languages/xml.tmLanguage.json' },
        ],
      }),
    })

    expect(highlighter.getLoadedLanguages()).to.include('myxml')
    expect(highlighter.getLoadedLanguages()).to.include('java')
    expect(warnings.join()).to.contain("Skipping language 'myxml'")
  })

  it('should load the asciidoc grammar when asciidoc is configured', async () => {
    const highlighter = await createHighlighter({
      logger,
      playbook,
      config: createConfig({ languages: ['asciidoc'] }),
    })

    expect(highlighter.getLoadedLanguages()).to.include('asciidoc')
    expect(warnings).to.be.empty()
  })
})

describe('ShikiSyntaxHighlighter', () => {
  let warnings
  const logger = {
    info: () => {},
    warn: (msg) => warnings.push(msg),
    error: (msg) => errors.push(msg),
    debug: () => {},
  }
  let errors

  const node = {
    getLogger: () => logger,
    hasAttribute: () => false,
    getAttribute: () => undefined,
    document: { getAttribute: () => undefined, reader: { file: 'test.adoc' } },
  }

  beforeEach(() => {
    warnings = []
    errors = []
  })

  it('should render blocks with unregistered languages without highlighting', async () => {
    const highlighter = await createHighlighter({
      logger,
      playbook: { dir: __dirname },
      config: { languages: ['java'], registerLanguages: [], theme: 'nord', themes: [] },
    })
    ShikiSyntaxHighlighter.setContext({ highlighter, config: { theme: 'nord' } })

    const syntaxHighlighter = new ShikiSyntaxHighlighter()
    expect(syntaxHighlighter.highlight(node, 'Item {}', 'qml', {})).to.equal('Item {}')
    // second block with the same language must not warn again
    expect(syntaxHighlighter.highlight(node, 'Rectangle {}', 'qml', {})).to.equal('Rectangle {}')

    expect(warnings.filter((msg) => msg.includes("'qml'"))).to.have.lengthOf(1)
    expect(errors).to.be.empty()
  })
})
