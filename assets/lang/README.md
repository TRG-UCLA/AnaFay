# English and Turkish

English is written in the pages and scripts. `tr.js` holds the Turkish for each piece of English text. To correct a
translation, edit the right-hand side in `tr.js`. After changing English text anywhere, change its left-hand side too:
`tools/tests/test_site.py` lists any text left without a Turkish version.

Numbers in angle brackets stand for links and bold text: `"See <1>Methods</1>."` becomes `"<1>Yöntemler</1> sayfasına bakın."`
They can move within the sentence but must all stay. Names in curly brackets, such as `{n}`, are filled in by the scripts.

`waiting.json` lists new English text whose Turkish has not been reviewed yet. It shows in English in both languages, and the
test allows for it. Take each line out when its Turkish goes into `tr.js`.

Pages ask browsers not to translate them (`translate="no"` and the `notranslate` tag). Keep both in new pages: technical
terms have set Turkish equivalents, which a machine translation would replace.

## In a module

- Text in the module's HTML needs only an entry in the Turkish list. Keep a module's entries in its own file, such as
  `tehlike/lib/tr.js`, holding `AnaFay.add("tr", {"English": "Türkçe"});`, and load it in the page's head after the shared parts.
- Text written by a script goes through `AnaFay.t("{n} curves", {n: 3})`, and numbers through `AnaFay.num(0.25)`, which
  writes 0,25 in Turkish. Put `data-live` on the element that receives it, and draw it again when the language changes:
  `document.addEventListener("languagechange", draw)`.
- `AnaFay.lang` is `en` or `tr`. Adding `?lang=tr` to an address opens the page in Turkish.
- Downloaded files keep the same column names in both languages.
