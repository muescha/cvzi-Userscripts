// ==UserScript==
// @name            Paywall redirect to Archive.today
// @name:de         Paywall weiterleitung auf Archive.today
// @namespace       https://greasyfork.org/en/users/20068-cuzi
// @version         2.23
// @description     Redirect spiegel.de faz.net zeit.de bild.de zerohedge.com Süddeutsche Zeitung SZPlus tagesspiegel paywall pages to archive.today
// @description:de  Leitet Spiegel.de faz.net zerohedge.com zeit.de/bild.de/Online Plus/Paywall/S+ Süddeutsche Zeitung SZPlus tagesspiegel Seiten automatisch auf archive.today
// @icon            https://spiegel.de/favicon.ico
// @author          cuzi
// @license         GPL-3.0-or-later

// @match           https://www.spiegel.de/*
// @match           https://www.zeit.de/*
// @match           https://ga.de/*
// @match           https://www.zerohedge.com/*
// @match           https://www.faz.net/*
// @match           https://m.faz.net/*
// @match           https://www.sueddeutsche.de/*
// @match           https://sz-magazin.sueddeutsche.de/*
// @match           https://www.tagesspiegel.de/*

// @match           https://www.manager-magazin.de/*
// @match           https://nytimes.com/*
// @match           https://www.nytimes.com/*
// @match           https://www.heise.de/*
// @match           https://www.bild.de/*
// @match           https://www.abendblatt.de/*
// @match           https://www.thueringer-allgemeine.de/*
// @match           https://www.stern.de/*
// @match           https://www.otz.de/*
// @match           https://www.kn-online.de/*
// @match           https://www.newyorker.com/*
// @match           https://www.washingtonpost.com/*
// @match           https://www.berliner-zeitung.de/*
// @match           https://www.boersen-zeitung.de/*

// @match           https://archive.today/*
// @match           https://archive.ph/*
// @match           https://archive.is/*
// @match           https://archive.fp/*
// @match           https://archive.fo/*
// @match           https://archive.li/*
// @match           https://archive.md/*
// @match           https://archive.vn/*
// @grant           GM.registerMenuCommand
// @grant           GM.xmlHttpRequest
// @connect         archive.today
// @connect         archive.ph
// @connect         archive.is
// @connect         archive.fp
// @connect         archive.li
// @connect         archive.md
// @connect         archive.vn
// ==/UserScript==

/** TODO

 https://www.waz.de/lokales/duisburg/article412078305/ploetzliche-wende-beliebte-eisdiele-in-duisburg-kehrt-wieder-zurueck.html#cxrecs_s
 https://www.wp.de/lokales/kreis-olpe/article412077834/flugzeug-stuerzt-auf-a-45-autobahn-ist-aktuell-voll-gesperrt.html

 *.Medium.com/*
 https://maarten-vanemmerik.medium.com/typescript-go-or-rust-c5f8bdac0097

 https://www.lvz.de/lokales/nordsachsen/taucha/feuerwehrmann-bei-einsatzfahrt-geblitzt-stadt-taucha-verhaengt-bussgeld-und-fahrverbot-AA7O6QO4BBCRTNNR2L5PPEC7LM.html

 https://www.freiepresse.de/nachrichten/sachsen/neues-von-neonazi-marla-svenja-liebich-jammer-post-aus-dem-gefaengnis-artikel14225548

 https://www.lvz.de/lokales/leipzig/asylbewerber-akrem-a-fuehrte-den-amokfahrer-von-leipzig-mit-einem-polizisten-ab-WJMZNCLXMBHWJLQ64QASQO2AVU.html

 https://www.aargauerzeitung.ch/international/hantavirus-teneriffa-wehrt-sich-gegen-einlaufen-der-hondius-ld.4165102

 https://www.nytimes.com/athletic/6423351/2025/06/13/pope-leo-xiv-mlb-white-sox-hat/

 see also:
 - github.com: [everywall/ladder: Selfhosted alternative to 12ft.io. and 1ft.io. Proxy to remove CORS headers and modify HTML](https://github.com/everywall/ladder)
 - github.com: [ladder-rules/ruleset.yaml at main · everywall/ladder-rules](https://github.com/everywall/ladder-rules/blob/main/ruleset.yaml)

 **/

/* global GM */
/* jshint asi: true, esversion: 8 */

(async function () {
  'use strict'

  // Eindeutiger Identifier für diese Seite/Navigation
  const pageTs = new Date().toISOString().substring(11, 23)
  const pageHash = document.location.href.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) & 0xffff, 0).toString(16).padStart(4, '0')
  const pageId = pageTs + '#' + pageHash

  console.log('[Script] pageId:', pageId)
  console.log('[Script] url:', document.location.href)
  console.log('[Script] title:', document.title)
  console.log('[Script] body length:', document.body?.innerText?.length)

  const nav = performance.getEntriesByType('navigation')[0]
  console.log('[Script] nav.responseStatus:', nav?.responseStatus)
  console.log('[Script] nav.name:', nav?.name)

  const scriptName = 'Paywall redirect to Archive.today'

  const archiveToday = {
    NEWEST: 'https://archive.fo/newest/',
    LATEST: 'https://archive.fo/latest/',  // Fallback bei 429
    HISTORY: 'https://archive.fo/'
  }

  function sleep(t) {
    return new Promise(resolve => setTimeout(resolve, t))
  }

  function stripUrl(originalUrl) {
    const url = new URL(originalUrl);
    return url.origin + url.pathname
  }

  function extractOriginalUrlFromArchiveUrl(archiveUrl) {
    const secondHttp = archiveUrl.indexOf('http', 8)
    if (secondHttp === -1) return null
    return decodeURIComponent(archiveUrl.slice(secondHttp))
  }

  const HISTORY_MARKER = '__paywallArchiveStayOnOriginal'
  const RETURN_HASH_PREFIX = '#noarchiveredir='
  const TITLE_PREFIX = '(noarchiveredir) '

  function shouldStayOnOriginal() {
    return history.state?.[HISTORY_MARKER] === location.href
  }

  function updateArchiveMarkerBanner() {
    const bannerId = 'paywall-archive-no-redirect-banner'
    let banner = document.getElementById(bannerId)
    if (!shouldStayOnOriginal()) {
      banner?.remove()
      return
    }
    if (!document.body) return
    if (!banner) {
      banner = document.createElement('div')
      banner.id = bannerId
      // Styles der Website sollen die Erklärung und den Link nicht verdecken.
      banner.style.setProperty('display', 'block', 'important')
      banner.style.setProperty('position', 'relative', 'important')
      banner.style.setProperty('z-index', '2147483647', 'important')
      const shadow = banner.attachShadow({ mode: 'open' })
      const style = document.createElement('style')
      style.textContent = `
        :host { all: initial; display: block; }
        aside {
          box-sizing: border-box; display: flex; flex-wrap: wrap;
          align-items: center; gap: 6px 16px; padding: 10px 16px;
          background: #fff4d6; color: #302719; border-bottom: 1px solid #d9b965;
          font: 14px/1.5 system-ui, sans-serif; text-align: left;
        }
        a { color: #154a8a; font-weight: 600; text-decoration: underline; }
        a:focus-visible { outline: 2px solid #154a8a; outline-offset: 3px; }
      `
      const note = document.createElement('aside')
      note.setAttribute('aria-label', 'Archivweiterleitung')
      const explanation = document.createElement('span')
      explanation.textContent = 'Automatische Archivweiterleitung pausiert (noarchiveredir). Du bleibst auf der Originalseite.'
      const retry = document.createElement('a')
      retry.textContent = 'Archiv erneut versuchen'
      retry.title = 'Archiv öffnen – auch per ⌘-/Strg-Klick oder Kontextmenü in einem neuen Tab'
      note.append(explanation, retry)
      shadow.append(style, note)
      document.body.prepend(banner)
    }
    // Echter Link ohne Click-Handler: Browserfunktionen wie „In neuem Tab öffnen“ erhalten.
    banner.shadowRoot.querySelector('a').href = archiveToday.NEWEST + encodeURIComponent(stripUrl(location.href))
  }

  function updateArchiveMarkerTitle() {
    if (shouldStayOnOriginal() && !document.title.startsWith(TITLE_PREFIX)) {
      document.title = TITLE_PREFIX + document.title
    }
    updateArchiveMarkerBanner()
  }

  function markedHistoryState(url) {
    const state = history.state
    // Website-State erhalten; primitive Werte nicht durch ein Objekt ersetzen.
    if (state !== null && (typeof state !== 'object' || Array.isArray(state))) {
      throw new Error('History-State der Website ist kein Objekt')
    }
    return { ...(state ?? {}), [HISTORY_MARKER]: url }
  }

  function restoreOriginalReturnMarker() {
    if (!location.hash.startsWith(RETURN_HASH_PREFIX)) return
    const originalUrl = new URL(location.href)
    try {
      originalUrl.hash = decodeURIComponent(location.hash.slice(RETURN_HASH_PREFIX.length))
      history.replaceState(markedHistoryState(originalUrl.href), '', originalUrl.href)
      updateArchiveMarkerTitle()
      console.log('[Archive] 429-Rückkehr: Originalseite bleibt geöffnet')
    } catch (err) {
      console.warn('[Archive] Rückkehrmarker konnte nicht übernommen werden:', err)
    }
  }

  function returnToOriginalWithoutRedirect(url) {
    // Ein neuer Original-Aufruf hat keinen State des früheren Eintrags.
    // Ein Fragment transportiert den Marker ohne zusätzlichen HTTP-Parameter.
    // Den vorherigen Hash im Marker erhalten und am Ziel wiederherstellen.
    const originalUrl = new URL(url)
    if (!['https:', 'http:'].includes(originalUrl.protocol)) return
    originalUrl.hash = RETURN_HASH_PREFIX + encodeURIComponent(originalUrl.hash)
    console.log('[Archive] Rückkehr ohne Archivweiterleitung:', originalUrl.href)
    location.replace(originalUrl.href)
  }

  function redirectUrl(hostname, url) {
    const archiveUrl = `${hostname}${encodeURIComponent(url)}`
    const originalUrl = new URL(url)
    let replaceCurrentEntry = false

    if (originalUrl.origin === location.origin) {
      try {
        // Originaleintrag markieren: Zurück soll keine neue Archivierung starten.
        history.replaceState(markedHistoryState(location.href), '', location.href)
        updateArchiveMarkerTitle()
        // Platzhalter ohne Laden hinzufügen, anschließend durch das Archiv ersetzen.
        // So bleibt das markierte Original auch bei sehr früher Weiterleitung erhalten.
        history.pushState(history.state, '', location.href)
        replaceCurrentEntry = true
      } catch (err) {
        console.warn('[Archive] Originaleintrag konnte nicht gesichert werden:', err)
      }
    }

    console.log('[Archive] Redirecting to:', archiveUrl)
    if (replaceCurrentEntry) {
      location.replace(archiveUrl)
    } else {
      location.assign(archiveUrl)
    }
  }

  restoreOriginalReturnMarker()
  updateArchiveMarkerTitle()
  window.addEventListener('popstate', updateArchiveMarkerTitle)
  window.addEventListener('pageshow', updateArchiveMarkerTitle)
  document.addEventListener('DOMContentLoaded', updateArchiveMarkerTitle, { once: true })
  // Manche Websites setzen ihren Titel nach dem Userscript erneut.
  new MutationObserver(mutations => {
    if (mutations.some(m => m.target.nodeName === 'TITLE' ||
      m.target.parentElement?.closest('title') ||
      Array.from(m.addedNodes).some(node => node.nodeName === 'TITLE'))) {
      updateArchiveMarkerTitle()
    }
  }).observe(document.documentElement, { childList: true, characterData: true, subtree: true })

  GM.registerMenuCommand(scriptName + ' - Archive.today page', () => redirectUrl(archiveToday.NEWEST, document.location.href))

  let running = false
  let firstRun = true

  async function main(callId = '') {
    const id = pageId + ' main#' + callId
    if (shouldStayOnOriginal()) {
      updateArchiveMarkerTitle()
      console.log('[main] ' + id + ' übersprungen – noarchiveredir')
      return
    }
    console.log('[main] ' + id + ' start, running:', running)
    if (running) {
      console.log('[main] ' + id + ' abgebrochen – running ist bereits true')
      return
    }

    // {
    //   hostname: 'spiegel',
    //   check: (doc, win) => {},
    //   stripUrl: false, // optional: defaults to true
    //   waitOnFirstRun: true, // optional: defaults to false
    //   action: (doc, win) => {}, // optional - defaults to `archivePage`
    // }

    const sites = [
      // remove query! https://www.waz.de/lokales/bochum/article409675023/stadt-bochum-droht-rentnerin-80-mit-abriss-ihres-neubaus.html
      // not reload with plus: https://www.bild.de/unterhaltung/stars-und-leute/freddie-mercury-angebliche-tochter-bricht-ihr-schweigen-68970a2463590b181298b35c
      {
        hostname: 'bild.de',
        check: (doc) => {
          return doc.querySelector('ps-lefty-next-web')
        }
      },
      {
        hostname: 'ga.de',
        samples: [
          'https://ga.de/bonn/stadt-bonn/sperrung-der-bonner-nordbruecke-das-sind-die-alternativen_aid-149331565',
        ],
        check: (doc) => {
          return doc.querySelector('#park-paywall')
        }
      },
      {
        hostname: 'otz.de',
        samples: [
          'https://www.otz.de/lokales/jena/article408800488/jan-boehmermann-macht-pause-in-einem-cafC3A9-in-jena-es-ist-voll-schoen-hier.html',
        ],
        check: (doc) => {
          return doc.querySelector('#paywall-container')
        }
      },
      {
        hostname: 'boersen-zeitung.de',
        samples: [
          'https://www.boersen-zeitung.de/banken-finanzen/rom-fordert-von-unicredit-angeblich-rueckzug-aus-russland',
        ],
        check: (doc) => {
          return doc.querySelector('.upscore-paywall-placeholder')
        }
      },
      {
        hostname: 'berliner-zeitung.de',
        samples: [
          'https://www.berliner-zeitung.de/article/russland-hochrisikoland-sparkasse-kuendigt-moskau-korrespondenten-das-konto-10026194',
        ],
        check: (doc) => {
          return doc.querySelector('#paywall-tabs')
        }
      },
      {
        hostname: 'washingtonpost.com',
        samples: [
          'https://www.washingtonpost.com/national-security/2026/03/06/army-82nd-airborne-iran/',
          'https://www.washingtonpost.com/style/fashion/2026/03/06/lily-allen-receipts-dress/',
        ],
        check: (doc) => {
          return doc.querySelector('#paywall-ui-responsive-modal, #wall-bottom-drawer')
        }
      },
      {
        hostname: 'newyorker.com',
        samples: [
          'https://www.newyorker.com/culture/goings-on/spring-culture-preview-2026',
        ],
        check: (doc) => {
          return doc.querySelector('div[data-testid="ArticlePageChunks"]')
        }
      },
      {
        hostname: 'kn-online.de',
        samples: [
          'https://www.kn-online.de/schleswig-holstein/zwei-tui-kreuzfahrtschiffe-im-konfliktgebiet-in-der-golfregion-PA7R5KEP2ZGP5H6G5VHT7YXZY4.html'
        ],
        check: (doc) => {
          return doc.querySelector('#contentMain div[data-testid="piano-container"] iframe[allow="payment"]')
        }
      },
      {
        hostname: 'abendblatt.de',
        check: (doc) => {
          return doc.querySelector('#paywall-container')
        }
      },
      {
        hostname: 'thueringer-allgemeine.de',
        check: (doc) => {
          return doc.querySelector('#paywall-container')
        }
      },
      {
        hostname: 'stern.de',
        samples: [
          'https://www.stern.de/politik/deutschland/fluchtpunkt-flughafen-kabul--wie-ein-soldat-die-evakuierung-erlebte-37080438.html',
          'https://www.stern.de/gesellschaft/rassismus--influencer-bogoku25-spricht-ueber-sorgen-und-aengsten-35515052.html',
        ],
        check: (doc) => {
          return doc.querySelector('.article__body > ws-paywall')
        }
      },
      {
        hostname: 'heise.de',
        check: (doc) => {
          return doc.querySelector('.js-upscore-article-content-for-paywall')
        }
      },
      {
        hostname: 'spiegel',
        check: (doc) => {

          // remove the nag screen - this not catch the nagscreen ;/ maybe disable with css: `display: none`?
          document.querySelector('div.OffsetContainer')?.remove();

          return doc.location.pathname.length > 1 && (
            doc.querySelector('[data-area="paywall"]') || (
              doc.querySelector('#Inhalt article header #spon-spplus-flag-l') &&
              doc.querySelectorAll('article h2').length === 1
            )
          )
        }
      },
      {
        hostname: 'tagesspiegel',
        check: (doc) => {
          return doc.querySelectorAll('#paywall').length !== 0
        }
      },
      {
        hostname: 'manager-magazin.de',
        check: (doc) => {
          return doc.querySelectorAll('main > article [data-area="paywall"] > [data-area="paywall"]').length !== 0
        }
      },
      {
        hostname: 'zeit.de',
        check: (doc, win) => {
          return doc.location.pathname.length > 1 && (
            doc.querySelector('.zplus-badge__link') ||
            (doc.getElementById('paywall')?.childElementCount ?? 0) !== 0 ||
            ('k5aMeta' in win && win.k5aMeta.paywall === 'hard')
          )
        }
      },
      {
        hostname: '.faz.net',
        waitOnFirstRun: true,
        samples: [
          'https://www.faz.net/aktuell/gesellschaft/menschen/wie-udo-lindenberg-jahrelang-um-einen-auftritt-in-der-ddr-kaempfte-19257368.html'
        ],
        check: (doc) => {
          return doc.location.pathname.endsWith('.html') && (
            doc.querySelector('.wall.paywall') ||          // desktop & mobile
            doc.querySelector('[class*=atc-ContainerPaywall]') || // desktop (alt)
            doc.querySelector('[id*=paywall]')             // mobile m.faz.net
          )
        }
      },
      {
        hostname: 'zerohedge.com',
        check: (doc, win) => {
          return doc.location.pathname.length > 1 && (
            doc.querySelector('[class*=PremiumOverlay] [class*=PremiumOverlay]') ||
            ('__NEXT_DATA__' in win && win.__NEXT_DATA__.props?.pageProps?.node?.isPremium === true)
          )
        }
      },
      {
        hostname: 'sz-magazin.sueddeutsche.de',
        check: (doc) => {
          return doc.location.search.includes('reduced=true') &&
            doc.querySelector('.articlemain__inner--reduced .paragraph--reduced')
        }
      },
      {
        hostname: 'sueddeutsche.de',
        check: (doc) => {
          return doc.location.search.includes('reduced=true') &&
            doc.querySelector('#sz-paywall iframe')
        }
      },
      {
        hostname: 'nytimes.com',
        check: (doc) => {
          return doc.querySelector('iframe[src*="captcha"]')
        }
      },
      {
        hostname: 'archive',
        info: 'reCAPTCHA',
        samples: [
          'https://archive.fo/o/Jwge5/https://www.spiegel.de/politik/deutschland/paragraf-188-im-strafgesetzbuch-die-meinungsfreiheit-anders-schuetzen-meinung-a-6bf6596a-7d88-4b8c-ba66-116d47d9975d',
        ],
        check: (doc, win) => {
          const nav = performance.getEntriesByType('navigation')[0]
          if (nav?.responseStatus !== 429) return false
          // /submit/ handles its own 429 retry – don't interfere
          // nav.name prüfen, nicht doc.location: nach 429-Redirect zeigt Browser / statt /submit/
          if (new URL(nav.name).pathname.startsWith('/submit/')) return false
          return doc.body?.innerText.includes('security check')
        },
        action: (doc, win) => {
          const nav = performance.getEntriesByType('navigation')[0]
          const archiveUrl = nav?.name
          if (!archiveUrl) {
            console.log('[Archive reCAPTCHA] nav.name nicht verfügbar')
            return
          }

          const originalUrl = extractOriginalUrlFromArchiveUrl(archiveUrl)
          if (!originalUrl) {
            console.log('[Archive reCAPTCHA] URL-Pattern nicht erkannt:', archiveUrl)
            return
          }

          console.log('[Archive reCAPTCHA] 429 + reCAPTCHA – Redirect zu Originalseite:', originalUrl)
          returnToOriginalWithoutRedirect(originalUrl)
        }
      },
      {
        hostname: 'archive',
        info: '429-empty-body',
        check: (doc, win) => {

          // Debug: immer loggen wenn wir auf einer archive-Seite sind
          console.log('[Archive 429-Check] id: ' + id)
          console.log('[Archive 429-Check] pageId: ' + pageId )
          console.log('[Archive 429-Check] url: ', doc.location.href)
          console.log('[Archive 429-Check] title: ', JSON.stringify(doc.title))
          console.log('[Archive 429-Check] body.innerText length: ', doc.body?.innerText?.length)
          console.log('[Archive 429-Check] body.innerHTML length: ', doc.body?.innerHTML?.length)
          console.log('[Archive 429-Check] body.innerText trimmed: ', JSON.stringify(doc.body?.innerText?.trim()?.substring(0, 50)))

          // Leerer Body = 429
          return doc.body?.innerText.trim() === '' && doc.title === ''
        },
        action: (doc, win) => {
          const latestPath = new URL(archiveToday.LATEST).pathname  // → '/latest/'
          const newestPath = new URL(archiveToday.NEWEST).pathname  // → '/newest/'

          const match = win.location.href.match(
            new RegExp(`archive\\.[a-z]+(?:${newestPath}|${latestPath}|/\\d+/)(https?.+)`)
          )
          if (!match) {
            console.log('[Archive] 429 – URL-Pattern nicht erkannt:', win.location.href)
            return
          }

          const originalUrl = decodeURIComponent(match[1])

          // War es schon ein /latest/ Versuch?
          const wasLatest = win.location.href.includes(latestPath)

          if (wasLatest) {
            // Beide haben 429 → aufgeben
            console.log('[Archive] 429 auch auf /latest/ – aufgegeben')
            return
          }

          // Erster 429 auf /newest/ → Fallback auf /latest/
          console.log('[Archive] 429 auf /newest/ – Fallback auf /latest/')
          redirectUrl(archiveToday.LATEST, originalUrl)
        }
      },
      // stripUrl & Reload Archive without query string when there is no result but query parameters
      // Detect empty history and add a link to google search: https://www.google.com/search?q={url}
      // example Page:
      // - https://archive.today/newest/https%3A%2F%2Fwww.spiegel.de%2Fpanorama%2Fjustiz%2Fpartnersuche-so-nehmen-schweizer-datingfirmen-viele-singles-aus-a-c3621399-2bbc-48be-9d55-e04d17e5f9aa%3Fsara_ref%3Dre-so-app-sh
      // - https://www.spiegel.de/panorama/justiz/partnersuche-so-nehmen-schweizer-datingfirmen-viele-singles-aus-a-c3621399-2bbc-48be-9d55-e04d17e5f9aa?sara_ref=re-so-app-sh
      // - https://www.spiegel.de/panorama/justiz/partnersuche-so-nehmen-schweizer-datingfirmen-viele-singles-aus-a-c3621399-2bbc-48be-9d55-e04d17e5f9aa%3Fsara_ref%3Dre-so-app-sh
      // - https://www.spiegel.de/panorama/justiz/partnersuche-so-nehmen-schweizer-datingfirmen-viele-singles-aus-a-c3621399-2bbc-48be-9d55-e04d17e5f9aa
      {
        hostname: 'archive',
        info: 'no-results-in-submit-form-add-google-link',
        check: (doc, win) => {
          const content = doc.querySelector('#CONTENT');
          if (!content) return false
          return content.firstChild.textContent === 'No results'
        },
        action: (doc, win) => {
          const input = doc.querySelector('form input[name="q"]')
          if (!input || !input.value) return false

          const url = input.value
          console.log('[Archive no-results] Google-Link eingebaut für:', url)

          const a = doc.createElement('a')
          a.href = 'https://www.google.com/search?q=' + encodeURIComponent(url)
          a.textContent = 'search at Google'

          const li = doc.createElement('li')
          li.style.padding = '15px 0'
          li.appendChild(a)

          const ul = doc.querySelector('#CONTENT ul')
          ul.insertBefore(li, ul.firstChild)
        }
      },
      {
        hostname: 'archive',
        info: 'check-for-paywall-in-archive',
        check: (doc, win) => {
          const input = doc.querySelector('#HEADER form input[name="q"]');
          if (!input || !input.value) return false;

          let inputHostname
          try {
            const url = new URL(input.value)
            inputHostname = url.hostname
          } catch (err) {
            console.warn('Invalid URL in input:', input.value)
            return false
          }

          return sites.some(site =>
            site.hostname !== 'archive' &&
            inputHostname.includes(site.hostname) &&
            site.check(doc, win)
          )
        },
        action: (doc, win) => {
          // Redirect to history of this page, if there is also a paywall in this archive
          // Only redirect once for this session
          // https://archive.ph/sCBdU - Link with History
          const key = doc.location.href
          const alreadyRedirected = win.sessionStorage.getItem(key)
          const historyLink = Array.from(doc.querySelectorAll('#HEADER form a'))
            .find(e => e.textContent.includes('history'))

          console.log('[Archive paywall-in-archive] alreadyRedirected:', !!alreadyRedirected, 'historyLink:', !!historyLink)
          if (!alreadyRedirected && historyLink) {
            win.sessionStorage.setItem(key, '1')
            console.log('[Archive paywall-in-archive] Redirect zu History:', key)
            redirectUrl(archiveToday.HISTORY, key)
          }
        }
      },
      {
        hostname: 'archive',
        info: 'intercept-o-links',
        check: (doc, win) => true,
        action: (doc, win) => {
          // /o/-Links abfangen bevor chrome-error://chromewebdata/ erscheint (429 mit leerem Body)
          // Original-URL nutzen → Script läuft normal und entscheidet selbst ob/wie archiviert wird

          function rewriteArchiveOLink(a) {
            if (a.dataset.archiveHref) return // already rewritten
            const originalUrl = extractOriginalUrlFromArchiveUrl(a.href)
            if (!originalUrl) return
            a.dataset.archiveHref = a.href
            a.title = (a.title ? a.title + '\n' : '') + 'rewritten link:\n- link: ' + originalUrl + '\n- from: ' + a.href
            a.href = originalUrl
            console.log('[Archive o-link] href rewritten → ', originalUrl)
          }

          function rewriteArchiveOLinks(root) {
            root.querySelectorAll('a[href*="/o/"]').forEach(rewriteArchiveOLink)
          }

          rewriteArchiveOLinks(doc)
          new MutationObserver(mutations => {
            for (const m of mutations)
              for (const node of m.addedNodes)
                if (node.nodeType === 1) rewriteArchiveOLinks(node)
          }).observe(doc.body, { childList: true, subtree: true })

          // Fallback für Links die vom Rewriter übersehen wurden
          doc.addEventListener('click', (e) => {
            const a = e.target.closest('a[href]')
            if (!a || !a.href.includes('/o/')) return
            const originalUrl = extractOriginalUrlFromArchiveUrl(a.href)
            if (!originalUrl) return
            e.preventDefault()
            e.stopPropagation()
            console.log('[Archive o-link] Fallback click intercepted → ', originalUrl)
            win.open(originalUrl, a.target === '_blank' ? '_blank' : '_self')
          }, true)
        }
      }
    ]

    if (false) {
      var doc = document
      console.log('[Archive before sites] id: ' + id)
      console.log('[Archive before sites] pageId: ' + pageId)
      console.log('[Archive before sites] url: ', doc.location.href)
      console.log('[Archive before sites] title: ', JSON.stringify(doc.title))
      console.log('[Archive before sites] body.innerText length: ', doc.body?.innerText?.length)
      console.log('[Archive before sites] body.innerHTML length: ', doc.body?.innerHTML?.length)
      console.log('[Archive before sites] body.innerText trimmed: ', JSON.stringify(doc.body?.innerText?.trim()?.substring(0, 50)))

    }


    for (const site of sites) {
      if (document.location.hostname.includes(site.hostname)) {
        const shouldWait = firstRun && site.waitOnFirstRun

        if (shouldWait) {
          // Wait a little the first time to let bypass-paywalls-firefox-clean do the job
          // if it fails to unblock the page, we will archive it in the second run

          firstRun = false
          await sleep(3000)
          break
        }

        const checkName = site.info ? `${site.hostname} (${site.info})` : site.hostname
        const result = await site.check(document, window)
        console.log(`[check] ${id} ${checkName}: ${!!result}`)
        if (result) {
          if (shouldStayOnOriginal()) return
          running = true

          if (typeof site.action === 'function') {
            site.action(document, window)
          } else {
            const href = document.location.href
            const shouldStrip = site.stripUrl ?? true
            const url = shouldStrip ? stripUrl(href) : href
            redirectUrl(archiveToday.NEWEST, url)
          }

          break
        }
      }
    }
    console.log('[main] ' + id + ' completed')
    firstRun = false
  }

  await main('1')
  await sleep(1000)
  await main('2')
  await sleep(5000)
  await main('3')
})()
