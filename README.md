# Huizenjacht – gedeelde website

Zelfde kaart en lijst als de oude webkaart (kaart links, lijst rechts, statustabs, J/K en 1-4),
maar de gegevens komen uit de iCloud-database van de iPhone-app (iCloud.com.maxba.huizenjacht, production).

- Bekijken: iedereen met de link, zonder account.
- Status, afvalreden en wijken wijzigen: na "Sign in with Apple ID" (rechtsboven). Elke huisgenoot schrijft
  alleen eigen records (`<woning>~<gebruiker>`, `wijken~<gebruiker>`), precies zoals de app; de jongste telt.
- Ververst elke 2 minuten en als je het tabblad terughaalt.

Instellen: zet het CloudKit API-token (webomgeving) in `config.js`:

    window.HJ_CONFIG={apiToken:"…",environment:"production"};

Het token is bedoeld om in een webpagina te staan; het geeft alleen leesrechten plus inloggen met een Apple ID.
