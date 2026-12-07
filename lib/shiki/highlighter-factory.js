const fs = require('fs')
const ospath = require('path')

// Async function to create a syntax highlighter using the Shiki library
async function createHighlighter ({ logger, config, playbook }) {
  // Log the process of creating the highlighter
  logger.info('Creating shiki highlighter ...')
  const shiki = require('shiki')
  logger.info(' > Instantiate shiki highlighter')

  // Check for the presence of 'asciidoc' in the languages configuration
  const asciidocIncluded = config.languages.includes('asciidoc')

  const registerLanguages = config.registerLanguages

  // Filter out 'asciidoc' and any language that shiki does not know about.
  // Unknown languages would otherwise make shiki crash while resolving
  // embedded languages (see https://github.com/lask79/antora-shiki-extension/issues/4)
  const filteredLanguages = filterLanguages(shiki, config.languages, registerLanguages, logger)
    .filter((lang) => lang !== 'asciidoc')

  if (registerLanguages.length > 0 || asciidocIncluded) {
    logger.info(' > Register custom language grammar:')
  }

  // If asciidoc is included, load its grammar
  if (asciidocIncluded) {
    const asciidocGrammarPath = ospath.join(__dirname, '../../data/languages/Asciidoctor.json')
    logger.info(`   > asciidoc -> ${asciidocGrammarPath}`)
    const asciidocGrammar = JSON.parse(fs.readFileSync(asciidocGrammarPath, 'utf8'))

    // Add asciidoc language with its configuration
    filteredLanguages.push({
      id: 'asciidoc',
      scopeName: 'text.asciidoc',
      grammar: asciidocGrammar,
      aliases: ['adoc'],
    })
  }

  // Register any additional languages specified in the configuration
  if (registerLanguages.length > 0) {
    for (const language of registerLanguages) {
      // Log and construct language registration information
      const grammarPath = ospath.join(playbook.dir, language.grammarPath)
      logger.info(`   > ${language.id} -> ${grammarPath}`)

      const registerLanguage = {
        id: language.id,
        path: grammarPath,
        scopeName: language.scopeName || '',
        aliases: language.aliases || [],
      }

      // Add the language to the filtered languages list
      filteredLanguages.push(registerLanguage)
    }
  }

  // Configure Shiki highlighter options
  const shikiOptions = {
    langs: filteredLanguages,
    theme: config.themes.length === 0 ? config.theme : undefined,
    themes: config.themes.length > 0 ? config.themes : undefined,
  }

  // Return the instantiated Shiki highlighter
  return await shiki.getHighlighter(shikiOptions)
}

function filterLanguages (shiki, languages, registerLanguages, logger) {
  const registeredLanguageIds = new Set(registerLanguages.map((language) => language.id))

  return languages.filter((language) => {
    if (language === 'asciidoc') return true

    // Languages registered via 'register_languages' are added as grammar
    // objects below. shiki cannot resolve them by name, so they must not be
    // part of the languages list (see README).
    if (registeredLanguageIds.has(language)) {
      logger.warn(
        `Skipping language '${language}': it is registered via 'register_languages' ` +
        "and must not be part of the 'languages' list."
      )
      return false
    }

    if (
      shiki.BUNDLED_LANGUAGES.some(
        (bundled) => bundled.id === language || (bundled.aliases || []).includes(language)
      )
    ) {
      return true
    }

    logger.warn(
      `Skipping unknown language '${language}': it is not bundled with shiki ` +
      '(see https://github.com/shikijs/shiki/blob/main/docs/languages.md). ' +
      "Custom grammars must be added via the extension's 'register_languages' option."
    )
    return false
  })
}

// Export the function
module.exports = { createHighlighter }
