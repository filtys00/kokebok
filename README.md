# Kokebok

Ein nettstad kor brukarar kan lagra oppskriftene deira.  
Ei meir utdjupande skildring fins i [`idea.md`](./idea.md).

## Korleis køyra

Installer Python 3.13.3

Installer avhengnadane  
`$ pip install -r requirements.txt`

Lag databasen og legg til testdataa  
`$ python setup_db.py`

Start tenaren  
`$ python main.py`

Det er ein testkonto med brukarnamnet `brukarnamn` og passordet `passord`.

## Direkte avhengnadar

| Versjon | Namn
|---------|----------------
| 1.2.0   | [filetype](https://pypi.org/project/Flask)
| 3.1.0   | [Flask](https://pypi.org/project/Flask)
| 1.1.0   | [python-dotenv](https://pypi.org/project/python-dotenv)
| 2.34.2  | [Requests](https://pypi.org/project/requests)
| 3.1.3   | [Werkzeug](https://pypi.org/project/Werkzeug)
| 3.5.13  | [Vue](https://vuejs.org/)

Ikona er kopiert frå [Material Design Icons](https://github.com/google/material-design-icons), og er lagra under [`./static/icons`](./static/icons).

Oppskriftene er kopiert frå notatblokka til Filip Tysvær, som igjen kopierte dei frå diverse nettsider og kjentfolk med tilpassingar. Dei er lagra i [`setup_db.py`](./setup_db.py).  
Tilknytte bilete er tatt av Filip Tysvær, før og under oppgåva. Dei er lagra under [`./user_images`](./user_images).

Teknikken for å tilpassa storleiken på `textarea` etter innhaldet er kopiert frå [css-tricks.com](https://css-tricks.com/the-cleanest-trick-for-autogrowing-textareas/) med tilpassingar. Den ligg i [`./static/css/default.css`](./static/css/default.css) under `[data-textarea-value]`

Det er lagra ein kopi av eksamensoppgåva i [`examproject.md`](./examproject.md).

## Gjeremål

|⬛| [Score Table](examproject.md#score-table)
|--|---------------------------
|✅| Log in and register users
|✅| Example data
|✅| JS Form validation
|✅| Sort or search possible
|✅| Preference stored
|✅| Update, delete data
|✅| AJAX request used
|✅| Fluid layout
|✅| Absolute used
|✅| Flex used
|✅| Semantic tags
|✅| Phone layout
|✅| Code separation
|✅| Data stored
|✅| Rest API
|✅| Server side validation
|✅| Errors handled and displayed
|✅| Authentication
|✅| Access control
