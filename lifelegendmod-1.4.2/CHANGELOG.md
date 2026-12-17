# Journal des changements

## 1.4.2 — 2026-12-16

### Le rouge direct
- Un rouge direct (code 1 dans la feuille de match du jeu) était lu comme « pas de carton » : la presse racontait un
  remplacement, et la suspension passait pour un cumul de jaunes. Lecture des bits 18-20 : 18 = expulsé, 19 = un jaune,
  20 = l'expulsion vient d'un 2e jaune (retour d'un joueur : rouge direct à la 62e, 3 matchs de suspension).

### La Licence : toutes les compétitions dans les rêves
- La liste des compétitions des rêves ne gardait que celles qui avaient déjà des matchs dans la sauvegarde : une carrière
  commencée le 1er janvier n'avait ni Premier League, ni Ligue des champions, ni Coupe du monde. Maintenant : toutes les
  compétitions de la sauvegarde, sans les matchs amicaux ni les phases (poules de maintien, barrages).

## 1.4.1 — 2026-12-15

### Cartons jaunes et rouges
- LifeLegend lit le carton de chaque joueur dans les feuilles de match du jeu : un jaune, deux jaunes puis le rouge, ou
  un rouge direct. Avant, un joueur expulsé passait pour remplacé (retour d'un joueur sur la 1.4.0).
- Après le match, la presse et Kop savent qu'il a été expulsé et que son équipe a fini à dix ; les cartons des autres
  joueurs des deux équipes sont aussi dans les faits donnés à l'IA, et le contrôle des faits corrige un carton inventé.
- La suspension posée par le jeu est lue dans la fiche du joueur : la presse sait combien de matchs il va manquer, et
  pourquoi (rouge, sinon sans doute un cumul de jaunes).

## 1.4.0 — 2026-12-15

### Influence : une page à elle, et un onglet Tactique
- **Dossier de carrière** et **Influence** quittent Mails : ce sont deux entrées de la barre de gauche, juste après Mails,
  avec leurs pastilles (offres, effets prêts). « Parler à… » et les fils d'Influence ouvrent toujours le message dans
  Mails.
- Influence en onglets : **Aperçu** (le terrain avec la photo et le nom de chacun, les jauges, l'effectif en barres de
  couleur ; « Proposer un système » montre les systèmes à cocher), **Tactique**, **Effectif** (la liste et une fiche à
  jauges par joueur), **Mercato** (avec « Ton avenir ») et **Décisions**.
- **Tactique** : le plan de jeu de ton club, comme dans l'écran du jeu « Plan de jeu ». Les 7 consignes, avec un petit
  terrain par phase (En défense, En transition, En possession), et les **3 curseurs** : Ligne défensive, Bloc équipe et
  Distance de soutien, en barres de 10 crans avec − et +. Des styles prêts (Tiki-taka, Bloc bas…) règlent tout d'un coup.
  La barre du haut dit combien de consignes changent, tes chances et l'avis de ton entraîneur.
- Plus tu en changes, plus c'est dur : un curseur bougé de 1 à 3 crans compte comme une consigne, de 4 à 6 comme deux,
  au-delà comme trois. Si ton entraîneur accepte, **Écrire dans le jeu** (Influence › Décisions) écrit les consignes
  et les curseurs dans ta sauvegarde (option « Influence : effets réels dans le jeu », Réglages › Sauvegarde), jeu
  fermé, avec une copie ; sa tactique défensive garde le même écart avec la
  principale. Curseurs vérifiés dans le jeu : les valeurs écrites s'affichent dans « Plan de jeu ».
- L'ancienne fenêtre « Style de jeu » est retirée. Les instructions avancées du jeu ne sont pas proposées : leurs codes
  dans la sauvegarde ne disent pas quelle instruction ils désignent.

### LifeStyle : placements, histoire d'amour et bilan de saison
- **Placements** dans Fortune : un livret (2 % par an), de l'immobilier locatif (dès 40 000 €, des loyers chaque
  mois), des fonds en bourse (6 % par an en moyenne, avec des hauts et des bas) et l'affaire d'un proche (un ami, un
  frère, une sœur : elle peut doubler ta mise, rapporter, te la rendre… ou tout perdre, et votre relation suit). La
  courbe de ton patrimoine (argent, placements et biens), avec le détail au survol. Placer n'est pas dépenser.
- **Histoire d'amour** dans Proches : une rencontre (tu choisis la personne), un premier rendez-vous, puis le couple,
  officiel ou discret, emménager, les fiançailles, le mariage ; une crise si la relation baisse. La presse n'en parle
  que si c'est public, sans détail intime.
- **Bilan de saison** : un nouvel onglet Saisons, avec la saison en cours et une carte par saison finie (argent,
  jauges, proches, moments forts). Une notification te prévient quand un bilan est prêt.
- **Ta vie compte à l'entraînement** : dans le bilan mensuel du staff, une Discipline d'au moins 70 et un Moral d'au
  moins 60 donnent un point d'entraînement de plus ; une Discipline sous 35 ou un Moral sous 25, un de moins. Rien
  quand LifeStyle est en pause.
- **Les décisions s'ouvrent dans une fenêtre** au-dessus de tout, une fois par décision. « Plus tard » la laisse dans
  LifeStyle › Décisions.

### Kop devient une communauté
- **Le blog des supporters devient la communauté de ton club sur Kop**, comme sur X. Elle garde son nom et son
  rédacteur, qui l'administre. À chaque synchro, 2 à 4 supporters y postent ; après un match ou une grosse nouvelle,
  l'administrateur y publie un post long (titre, texte, « Afficher plus »). Tu peux y poster : seuls ses membres te
  répondent. Menu **Communautés** (la tienne, les anciennes), une page par communauté (bannière aux couleurs du club,
  membres, À la une, Récent, À propos, règles). Les anciens billets du blog deviennent des posts longs à leur date.
- **Les stars du football** réagissent à tes posts : elles répondent, aiment ou se taisent selon ta notoriété face à
  la leur. Leurs comptes finissent par « KOP » (@LeoMessiKOP) et elles ne sont présentes que si ton jeu les a. Après
  une longue blessure (45 jours et plus), tes coéquipiers, puis des stars si tu es connu, te soutiennent.
- **Messages privés à n'importe quel joueur du jeu** : Kop › Messages, « Nouveau message », au moins 3 lettres de son
  nom. Un joueur d'un autre club te répond ou t'ignore selon votre notoriété ; s'il répond, la conversation continue.
- **Ton rival, tu le choisis** : Scoreline › Rival, parmi les joueurs des autres clubs de ton championnat (« La presse
  choisit » rend la main). Un supporter de son club réagit sur Kop.
- **Des journalistes « clins d'œil »** dans 12 pays (France, Angleterre, Espagne, Italie, Allemagne, Portugal,
  Pays-Bas, Belgique, Turquie, Mexique, Brésil, Argentine) : des personnages qui rappellent des figures connues (nom
  changé, même style), jamais la vraie personne. **Fabrizio Romani** annonce les vraies offres de ta sauvegarde, et son
  « Here we go! » quand tu signes ailleurs. Ailleurs, les journalistes restent inventés.
- **Supprimer un post ou une réponse** : menu « … », « Supprimer » (tes posts comme ceux des autres). Une citation d'un
  post supprimé affiche « Ce post n'est plus disponible ».
- Après un match, la conférence de presse de ton coach et un coéquipier en zone mixte sur Kop.
- Aucune requête d'IA en plus pour tout cela : ça passe par l'édition qui part déjà.

### Presse, coéquipiers et proches
- **Conférence d'avant-match** : avant un gros match (derby, coupe, choc du haut de tableau) ou un match de championnat
  sur quatre, jamais en amical. Ton coach te prévient par mail, et pour un gros match (ou une fois sur deux) il est
  assis à côté de toi et répond lui-même à une ou deux questions.
- **Après le match**, le coéquipier qui a marqué ou fait la passe décisive t'accompagne (sinon, un sur trois) et répond
  à une question. Leurs mots sont cités tels quels ; seuls les tiens comptent pour tes promesses et ta conduite.
- **Tes coéquipiers ont un caractère public** (leader, discret, chambreur, sanguin, travailleur, showman, mentor,
  perfectionniste, compétiteur), choisi par l'IA d'après ce qu'elle sait du vrai joueur, sans rien de privé. Ils
  parlent avec ce caractère dans le Vestiaire, et la presse te pose des questions sur eux.
- **Ta famille et ton ami d'enfance t'écrivent** dans Mails : un parent inquiet pour ta blessure, ton transfert, une
  rumeur (« c'est vrai ? »), un grand match, un repas de famille. Au plus un mail tous les 28 jours de jeu (7 pendant
  une blessure), dans le ton de votre relation.
- **Tes blessures sont connues** : les matchs manqués blessé le restent une fois guéri. La presse et Kop ne disent plus
  que tu étais « sur le banc », les supporters te souhaitent un prompt retour, et ces matchs ne comptent plus contre ta
  place dans l'équipe.
- **Le journal national à ton nom** : un journal inventé par langue (La Transversale, The Crossbar, El Travesaño, La
  Traversa, O Travessão, Der Querpass, Перекладина, Xà Ngang), ou le nom que tu tapes dans Réglages › Le monde ›
  Journal national. LifeLegend ne contient aucun vrai média.

### IA : Ollama sur ton PC
- **Ollama (sur ton PC), gratuit** : un nouveau fournisseur, sans clé. Le modèle gemma4:12b tourne sur ton ordinateur
  (il faut installer Ollama et télécharger le modèle, environ 8 Go). Il écrit moins bien que Gemini, mais sans quota.
- **Relais sur ton PC** (Réglages › Intelligence artificielle, décoché par défaut) : quand l'IA choisie ne peut plus
  écrire (quota du jour épuisé, service surchargé, réseau coupé), Ollama prend le relais pour finir la synchro.
- **Contenu de base seulement** (même onglet) : pour soulager l'IA, LifeLegend saute le football du reste du monde et
  ne garde que toi, ton club et ton championnat.
- Modèles mis à jour : gpt-6.3-astra (OpenAI) et mistral-large-4-0 (Mistral) remplacent des noms qui n'existent plus.
- Kop : quand l'IA s'arrête à sa limite de longueur au milieu des discussions, les discussions complètes sont gardées
  (avant, toute la réponse était perdue).

### La Transversale : nouveau look
- Même contenu, nouveau style : en-tête centré, rubriques en petites capitales, la date, la devise du journal et une
  recherche à l'ouverture, un bandeau des résultats qui défile sous la une, « Dernières infos » en grand article et
  quatre cartes, « À la une aussi » sur une bande sombre, les signatures dans « La rédaction ».
- **Médaillons** : le visage d'un joueur ou d'un entraîneur dans un cercle aux couleurs de son club, avec l'écusson en
  pastille. Sans visage dans le jeu : l'écusson.
- **Visages nettoyés** : le liseré blanc, le fond pris dans les cheveux et le bord crénelé des visages du jeu ne se
  voient plus. Ton jeu n'est pas touché.

### Relooking
- Réglages : un nouvel interrupteur (croix, puis coche) et un curseur doré sous les onglets. Boutons en relief.
  L'écran des Nouveautés est numéroté comme un programme de match. Éléments d'Uiverse (licence MIT, crédits dans
  THIRD-PARTY-NOTICES.txt).

### Football Life 2027 : mieux lu
- **Écussons** : toutes les équipes de Scoreline ont le leur (3 795 sur 3 795 avec GigaSoFrench, contre 1 077), et
  l'étape des écussons de la synchro passe de 9 s à 1 s.
- **Apertura et Clausura** (Liga MX, Liga de Expansión MX, MLS du GigaPack) : après l'Apertura, le championnat de ton
  club est le tournoi qui se joue (signalé par un joueur). Le titre de l'autre tournoi compte, pas comme une coupe.
- **Dates du mercato** : dans Football Life 2027, LifeLegend ne trouvait pas le calendrier de la saison (« Introuvable
  dans cette sauvegarde : mercato » à chaque synchro). Il lit maintenant l'ouverture et la fermeture des mercatos d'été
  et d'hiver.

### Corrections
- **Partager en image** ne marchait plus (« clipboard.writeImage is not a function ») : l'image est de nouveau copiée.
- Mails de tes proches en russe : un mail pouvait être rattaché au mauvais proche.
- Textes restés en français dans les autres langues : les pays de Scoreline, « dans le Vestiaire », l'onglet Score de
  Panthéon.
- Nouvelle carrière : le champ libre « Raconte son histoire » est retiré ; pour un joueur créé, La Licence l'écrit.
- Le journal de synchro et les Réglages disent exactement ce que LifeLegend écrit dans une sauvegarde agrandie (style
  de jeu, mise à l'écart, points d'entraînement, repos).

### La Licence : d'où vient ton joueur créé
- Un questionnaire pour un joueur créé seulement, en sept étapes : **Identité** (son nom complet, son surnom, sa
  naissance, ses nationalités, les origines de ses parents, son caractère de tous les jours et ce qui compte pour lui),
  **Famille** (qui l'a élevé, ses frères et sœurs ajoutés un par un, où il a grandi, l'argent à la maison),
  **1ère licence** (où il a commencé, ses clubs de jeunes et ses saisons, son plus bel exploit, son meilleur souvenir),
  **Promesse** (ses rêves, composés avec des listes), **Adolescence** (sa formation, le jour où tout a basculé),
  **Vestiaire** (son profil lu dans le jeu, sa marque de fabrique, sa célébration, face aux micros) et **Histoire**.
  Les pays se choisissent dans les sélections nationales de ta sauvegarde (143 avec le GigaPack). Sa sélection, son
  âge, sa taille et son poste restent ceux du jeu. Aucune limite de choix ; tes réponses sont gardées au fil de l'eau,
  et un bouton grisé dit ce qui manque. « Tirer au sort » remplit tout d'un coup.
- **Son histoire** : à la fin, l'IA l'écrit à partir de tes réponses, **en une seule requête**, quand tu cliques sur
  « Écrire son histoire » (jamais pendant une synchro). Tu la relis, tu la corriges : elle devient sa biographie, celle
  que la presse, Kop et Panthéon tiennent pour vraie. Si tu changes tes réponses ensuite, un message te le rappelle.
- **Ce que ça change**, sans rien écrire dans ta sauvegarde du jeu : ses proches dans LifeStyle suivent qui l'a élevé
  (sa mère seule, ses grands-parents…) et ses frères et sœurs ; l'argent à la maison décide de son argent de départ ;
  ses samedis soir à 16 ans comptent dans sa Discipline (« Ton adolescence ») ; son agent garde le ton de ses premiers
  mots (l'ambitieux pousse vers un transfert et écrit toutes les quatre semaines au lieu de six, le patient veut du temps
  de jeu, le fidèle préfère prolonger).
- **Sa carte d'identité vit avec lui** : chaque année à sa date de naissance (date du jeu), les supporters sur Kop, sa
  famille et ses coéquipiers lui souhaitent un bon anniversaire ; pour une nouvelle vie LifeStyle, sa mère et son père
  ont des prénoms du pays de leur origine ; et s'il a une autre nationalité, par lui ou ses parents, la presse peut parler
  de l'autre sélection qui le veut, jusqu'à son premier match officiel avec la sienne. Tout passe par l'édition qui
  existe déjà : aucune requête de plus.
- **Sa promesse est suivie toute sa carrière** : jouer une Coupe du monde, mettre les siens à l'abri (un logement prêté
  à sa famille ou un million de côté), gagner la Ligue des champions, un titre avec sa sélection, le footballeur de
  l'année du jeu, ou porter le maillot de son club de cœur. Le jour où il la tient, La Transversale lui consacre un
  article et Panthéon un chapitre ; à sa retraite, l'épilogue dit s'il l'a tenue.
- Où la trouver : à la création d'une carrière (étape « Sa biographie ») et dans **Réglages › Ton joueur › Ton
  histoire** pour une carrière déjà commencée.

### LifeStyle : ta carrière s'invite dans ta vie
- **Déménagement** quand tu changes de club : si tu possèdes ton logement, tu choisis de le vendre, de le mettre en
  location (il te rapporte un loyer chaque année, versé à chaque synchro) ou, dans le même pays, de faire la route
  chaque jour ; à l'étranger, la troisième réponse est d'y laisser vivre ta famille. Si tu louais, le club te propose un
  appartement meublé, ou tu cherches toi-même. Dans « Ce que tu possèdes », un logement loué ou prêté le dit, avec
  « Y habiter de nouveau » ; les loyers apparaissent dans les revenus et les mouvements.
- **Décisions liées à ta carrière**, étiquetées « Carrière », qui passent avant les autres : la chanson d'arrivée
  devant le vestiaire (une semaine après un transfert), les cours de langue à l'étranger (deux semaines après), la
  rééducation après une blessure de deux semaines ou plus, ta famille au stade pour ta première sélection, ta réaction
  quand tu n'es plus retenu, la fête d'une prolongation, les vacances de fin de saison, l'adieu aux supporters quand
  ton départ est signé. Le texte est écrit dans l'édition qui part déjà : aucune requête d'IA en plus.
- **Retraite** : l'édition d'adieu et l'épilogue « Cinq ans plus tard » connaissent ta vie hors du terrain (tes
  logements, tes voitures, ta fondation, tes proches, tes choix marquants) ; les articles ne parlent que de ce qui est
  public, jamais de ton argent.
- **La Relève** : une nouvelle carrière qui se déclare « le fils » de ton ancien joueur commence avec un quart de sa
  fortune et sa plus belle maison ; son père est ton ancien joueur, et sa mère la compagne qu'il avait. « Le protégé »
  ne reçoit rien.
- **Prévenu à temps** : quand une synchro t'apporte une décision, la notification le dit (« Voir » ouvre Décisions) ;
  si tu joues pendant une synchro automatique, Windows te prévient aussi, puisqu'une décision sans réponse prend la
  réponse passive à la synchro suivante.

### LifeStyle : nouveau dessin, façon tableau de bord
- D'après des références (un tableau de bord d'équipe sombre, une boutique en ligne) : fond noir, cartes aux coins
  larges, accent doré, orange pour ce qui presse, points de couleur ; version claire en thème clair. Les onglets sont
  soulignés sous le grand titre, et « Décisions » montre combien attendent une réponse.
- **Ma vie** : l'argent mis de côté, les décisions en attente et tes proches en trois cartes ; les jauges en barres
  (avec un trait pour leur cible) et « Ce qui compte » en colonne à droite ; la boutique à portée dessous.
- **Décisions** en colonnes : « À décider », « À suivre » (les suites attendues de tes choix, avec leur date
  approximative) et « Décidées ».
- **Fortune** en boutique, façon boutique en ligne : filtres à cocher (prix, gamme) à gauche ; un panneau clair avec
  les catégories en pastilles, trois bandeaux (ce qui est à ta portée, ta prochaine gamme, les vacances), les onglets
  « Tous les articles / À ta portée / Hors de portée » (ouverte sur « À ta portée »), et des cartes compactes : nom, une
  ligne d'effets, la photo, le prix et « Acheter ». Une carte se soulève au survol.
- **Bas de Fortune** : sous « Ce que tu possèdes », un **Bilan** (ce qui est vraiment entré et sorti depuis la date
  indiquée, poste par poste : salaire, contrat et primes, train de vie, achats, reventes, décisions, et le total). Les
  **Mouvements** sont groupés par jour : la date et les jours de jeu payés en tête, avec le total du jour, puis une
  ligne par opération ; les plus récents d'abord, puis « Afficher plus ».
- **Des photos dans la Boutique** : les 48 articles ont la leur (logements, voitures, montres, vacances, cadeaux, dons),
  dans les cartes, les bandeaux et « Ce que tu possèdes ». Elles viennent de pngimg.com (CC BY-NC 4.0) et, pour neuf
  montres et l'Audi RS 3, de pngegg.com (usage non commercial) ; crédit dans Réglages › À propos et
  THIRD-PARTY-NOTICES.txt. Un article sans photo garderait l'icône de sa catégorie.
- Catalogue : six montres de plus (Tissot Seastar 1000, TAG Heuer Formula 1, IWC Mark XVIII, Rolex Datejust, Day-Date et
  Yacht-Master II) ; la McLaren 720S, la Rolls-Royce Ghost et la Ferrari 812 Superfast remplacent la 750S, le Cullinan et
  le Purosangue.
- **Proches** en liste façon messagerie, une pastille de couleur sur l'avatar pour la relation ; le formulaire du ou de
  la partenaire n'est plus écrasé.

### Kop : un nouveau dessin, des liens qui marchent
- Nouveau dessin, d'après une référence : un panneau uni (sombre ou clair selon le thème), trois colonnes séparées
  par un filet, le fil en lignes, les onglets soulignés de bleu, le menu gris avec une barre bleue, « Poster » en bas
  du menu, les panneaux de droite en cartes. Ton nom et ton pseudo en bas du menu ne sont plus coupés.
- Cliquer un compte de « Comptes à voir » (ou un nom, un avatar) depuis un post ouvert ouvre enfin son profil : le post
  restait affiché. Le bouton retour ramène au post.
- Les **@mentions** dans les posts, les citations, les bios et les notifications sont cliquables : elles ouvrent le
  profil du compte cité (le tien pour ton @). Un @ qui n'existe pas sur Kop reste du texte.

### Kop : plus fluide
- Le fil arrive par paquets de 30 posts, et les suivants se chargent tout seuls quand tu approches du bas, comme sur
  X. Avant, « Pour toi » dessinait près de 300 posts d’un coup et les redessinait à chaque clic (j’aime, menu,
  onglet) : 150 à 500 ms de blocage. C’est maintenant 30 à 60 ms. En revenant d’un post, tu retrouves ta place.
- En défilant, les posts sont là tout de suite : ils ne restent plus invisibles avant de « monter ». Les tendances
  ne sont plus recalculées à chaque clic, et l’en-tête du fil n’a plus de flou à recalculer pendant le défilement.
- Le bandeau « Afficher N nouveaux posts » prend toute la largeur du fil, texte bleu centré : il était collé à
  gauche, réduit à son texte.
- **Messages** : chaque conversation prend toute la largeur de la colonne (elle était réduite à 550 px, collée à
  gauche), et « Nouveau message » a sa barre, avec ses marges.

### Première configuration : une étape « Ton jeu »
- La fenêtre de première configuration a une étape de plus, entre « Ta sauvegarde » et « Ta clé d'IA » : le dossier du
  jeu (pour les noms des joueurs et les écussons, détecté tout seul, ou à choisir) et l'écriture dans la sauvegarde
  (réorientation d'offres, effets réels d'Influence), décochée par défaut. Les mêmes réglages qu'avant, dans les
  Réglages, mais visibles dès l'installation.

### Scoreline : les équipes sans nom
- Dans une sauvegarde agrandie (Football Life 2027), la table des équipes dépasse les 4 096 places du jeu de base :
  5 225 équipes dans une vraie carrière. LifeLegend s'arrêtait à 4 096, et 125 compétitions (Championnat des Comores,
  National League South, divisions turques, saoudiennes, croates…) n'avaient ni noms d'équipes ni écussons. Toutes
  les équipes sont lues maintenant. Les demandes d'Influence vers un de ces clubs trouvent aussi sa fiche.

### Entraînement : le bonus du staff
- **Chaque mois de jeu**, ton coach fait le point avec le staff et te donne un bonus de −3 à +3 points
  d'entraînement : +2 si tu tiens tous tes objectifs (+1 si tu en as déjà atteint une partie), +1 pour un
  comportement irréprochable, +1 pour une forte influence au club ; −1 ou −2 pour une relation tendue ou rompue avec
  lui, −1 si le club t'a écarté du groupe, −1 pour une influence faible, −1 si tu n'as tenu aucun objectif.
- Quand ton bonus change, il t'écrit dans Mails, avec ses raisons. Sous son mail, **« Appliquer dans le jeu »** écrit
  la différence dans ta sauvegarde, jeu fermé, et LifeLegend en garde une copie. Comme dans le tutoriel Cheat Engine
  « Permanen Point Training » : seuls tes **points restants** changent, jamais le total. Un gain s'y ajoute, à placer
  toi-même dans l'écran Entraînement ; une perte les prend d'abord, puis un point à la fois dans ta barre la plus
  haute.
- Le bonus est un niveau, pas un cumul : passer de +2 à +3 ajoute un point. Un bilan pas écrit est remplacé par celui
  du mois suivant. Scoreline › Joueur › Capacités montre ton bonus du moment, écrit dans le jeu ou à écrire. Aucune
  requête d'IA en plus.

### Repos et banc : ton coach décide vraiment dans le jeu (idée d'un joueur)
- **Fatigue** : après 3 matchs de 60 minutes ou plus en 8 jours, ton coach t'écrit dans Mails (« Repos contre … »),
  avec les matchs en question. Seulement en championnat, jamais pour un derby, au plus une fois par mois.
- Sous son mail, **« Appliquer dans le jeu »** met tes 13 postes sur « Poste non souhaité » dans l'écran **Poste
  préféré** du jeu, jeu fermé, avec une copie de ta sauvegarde : le jeu te met alors sur le banc. Le jeu décide un
  match à l'avance : tu joues encore le prochain match, et tu commences sur le banc au suivant. LifeLegend garde tes
  vrais réglages ; après le prochain match, ton coach te dit de les remettre (**« Remettre mes postes »**), pour un seul
  match sur le banc.
- **« Je veux jouer »** : rien n'est écrit dans le jeu, mais ton coach le prend mal, et votre relation se tend un peu.
- **Relation rompue avec ton coach** : il te met sur le banc, pour de vrai dans le jeu, tant que ça ne va pas mieux ;
  il te prévient quand tu peux remettre tes postes.
- Si tu changes toi-même tes postes dans le jeu, LifeLegend n'y touche plus. Aucune requête d'IA en plus.

### Scoreline : l'entraînement lu aussi avec le GigaPack
- Dans une sauvegarde agrandie par le GigaPack de Football Life 2027, les réglages de l'écran Entraînement ne sont
  pas à la même place : LifeLegend ne les trouvait pas, et Scoreline › Joueur n'avait pas d'entraînement. Ils sont
  lus à leur nouvelle place, ou cherchés par leur forme si un autre pack les déplace encore.

### Les mêmes buts sur tous les écrans (signalé par un joueur)
- Dans certaines sauvegardes Football Life 2027, des joueurs des effectifs portent le même numéro interne que le joueur
  créé (400 joueurs dans 190 clubs pour la carrière qui l'a signalé). Quand un adversaire de son club en aligne un, le
  jeu fait jouer le joueur créé **pour les deux équipes** : dans la carrière du rapport, 90 minutes et 3 buts pour Lecce
  et 45 minutes et une passe décisive pour Como, dans le même match. Le jeu lui-même s'y perd : ses « Résultats de la
  saison » et son « Palmarès » ne donnent pas le même nombre de buts.
- LifeLegend aussi : la fiche du joueur prenait la ligne de l'adversaire, l'effectif du club celle du club (45 buts
  d'un côté, 49 de l'autre), et les buteurs de la compétition comptaient le match deux fois. Sa ligne dans l'équipe
  adverse est maintenant celle d'un joueur inconnu : fiche, effectif, buteurs, classements et compositions donnent les
  mêmes chiffres. Le journal de la synchro dit combien de fois c'est arrivé. Une synchro remet tout d'aplomb.
- LifeLegend repère maintenant ce problème tout seul, à chaque synchro, avant qu'il arrive. S'il trouve des joueurs
  d'autres équipes qui portent le numéro de ton joueur, la notification de fin de synchro te prévient, et
  **Réglages › Sauvegarde** montre une section « Problème dans ta sauvegarde » : combien de joueurs et d'équipes sont
  concernés, tes prochains matchs contre ces équipes, et combien de fois c'est déjà arrivé. LifeLegend ne modifie pas
  la sauvegarde : le rapport (À propos › Signaler un problème) contient ce contrôle, pour le signaler.

### L'ordre des buts en Football Life 2027
- La sauvegarde garde, juste après un match, l'ordre de ses buts avec leur minute, le buteur et le passeur. En
  Football Life 2027, LifeLegend n'en lisait aucun : il attendait les numéros de joueurs du jeu sans patch. Il vérifie
  maintenant que le buteur et le passeur ont joué ce match, et compte les minutes de la deuxième mi-temps et de la
  prolongation depuis le coup d'envoi (le jeu les compte depuis le début de chaque période).
- Les buts de ton dernier match s'affichent dans l'ordre, avec leur minute, dans Scoreline, et l'IA peut raconter qui a
  ouvert le score et quand. Le jeu garde ce compte rendu jusqu'au match suivant de ton club ; il n'en fait pas quand
  ton joueur n'a pas joué.

### Prolongations et tirs au but (signalé par un joueur)
- LifeLegend ne lisait que le score à la 90e minute. Un match gagné **en prolongation** apparaissait comme un nul, et
  une **séance de tirs au but** n'existait pas. La sauvegarde garde les deux : les buts de la prolongation et le
  score de la séance (vérifié sur 57 334 matchs d'une vraie carrière : 516 prolongations, 201 séances).
- Le score est maintenant le score final, prolongation comprise, suivi de « a.p. » ou « (t.a.b. 4-3) » partout :
  La Transversale, le journal local, Scoreline, Mails, Panthéon, les posts des clubs et des compétitions. Une séance
  gagnée compte comme une victoire pour le post du club, une promesse « on gagne » et un chant ; une finale gagnée aux
  tirs au but est un trophée. Dans les statistiques, le match reste un nul, comme dans le football réel.
- L'IA sait comment chaque match s'est fini et raconte la prolongation ou la séance (règle 43).

### Moins de blocages
- Ouvrir **Kop** ou **La Transversale** figeait LifeLegend une à deux secondes sur une longue carrière : l'animation
  d'entrée relisait la position de chaque bloc juste après avoir modifié le précédent (toute la mise en page refaite à
  chaque bloc), et la recherche des clubs et des personnes cités dans les articles recréait ses expressions à chaque
  appel. Mesuré sur une copie d'une vraie carrière (408 posts) : La Transversale passe de 1,5-1,9 s à 0,13 s, Kop de
  1,15 s à 0,22 s, un « J'aime » de 0,16 s à 0,12 s. Les dates et nombres affichés réutilisent aussi leurs outils de
  formatage au lieu d'en créer un à chaque fois.

### L'héritier : une nouvelle carrière liée à une ancienne
- Dans la fenêtre « Nouvelle carrière », sous sa biographie : **Son fils** ou **Son protégé**, puis le joueur d'une de
  tes anciennes carrières de LifeLegend (pour un joueur créé, s'il y a déjà une autre carrière).
- LifeLegend garde le résumé de l'ancienne carrière (clubs, matchs, buts, trophées, palier) : sa première édition le
  présente avec cet héritage, la presse et Kop comparent vos carrières de temps en temps, Panthéon l'écrit dans sa
  fiche (« Fils de… », avec le **club de cœur**), et jouer pour ou contre le club de cœur devient une histoire à part.
  Aucune requête en plus.

### La retraite racontée
- Dans **Panthéon › Fin de carrière** : « Annoncer ma retraite », avec ton communiqué (pré-rempli avec tes saisons, tes
  matchs, tes buts et tes clubs, à modifier comme tu veux). Tu peux revenir sur ta décision jusqu'à ta synchro suivante.
- Cette synchro publie l'**édition d'adieu**, même sans match, dans la requête habituelle (aucune requête en plus) :
  ton communiqué sur Kop sous ton nom, le merci de ton dernier club, l'hommage de ton **club de cœur** (celui où tu as
  joué le plus) selon tes saisons et tes titres là-bas : une plaque dans le couloir du stade (2 saisons ou un titre),
  ton numéro retiré (5 saisons, ou 3 saisons et 2 titres) ou une statue devant le stade (7 saisons et 2 titres, ou 10
  saisons). Puis un numéro spécial de La Transversale (l'annonce, le portrait de ta carrière, tes chiffres, un édito),
  les réactions sur Kop, les mails d'adieu, un chapitre de Panthéon et l'épilogue « Cinq ans plus tard », gardé dans
  Panthéon.
- Ensuite la carrière est close : une synchro n'écrit plus rien pour elle. « Reprendre ma carrière » la rouvre, et la
  synchro suivante raconte ton retour.
- Ton numéro de maillot est maintenant lu dans la sauvegarde (pour le numéro retiré). Un héritier d'une carrière
  retraitée sait comment elle s'est finie.

### Score de carrière
- Une nouvelle partie **Score** dans Panthéon : une note sur **1000** et un palier (**Espoir**, **Professionnel**,
  **Confirmé**, **Star**, **Superstar**, **Légende**), avec les points qui manquent pour le suivant et le détail de
  chaque part : matchs, buts et passes décisives, notes, trophées, distinctions, sélection, succès.
- Calculé à chaque synchro sur les saisons suivies par LifeLegend, sans IA.

### Succès de carrière
- **26 succès** en bronze, argent et or, lus dans ta sauvegarde : premier but, doublé, triplé, quadruplé, 50 et 100
  buts, 20 buts en une saison, passes décisives, 50, 100 et 300 matchs, notes de 8 et de 9, homme du match (1 et 10
  fois), équipe type de la journée, joueur du mois des supporters, distinction de fin de saison, premier trophée,
  titre, montée, première sélection, but en sélection, Légende du club.
- Une nouvelle partie **Succès** dans Panthéon : la grille, les acquis en couleur avec leur date et leur match, les
  autres avec ce qu'il faut faire. Ce que tu avais déjà fait avant cette version est rangé sans bruit.
- Chaque nouveau succès est annoncé sur Kop par **Scoreline** (trois au plus par synchro, les plus rares d'abord), et
  les supporters y répondent dans l'édition. Écrit par LifeLegend dans ta langue : aucune requête en plus.

### Le caractère de ton entraîneur
- Chaque entraîneur a un caractère : **Formateur**, **Exigeant**, **Tacticien** ou **Protecteur** (toujours le même
  pour le même homme). Il s'affiche dans Influence (panneau « Ton entraîneur »), et l'IA le fait parler et
  décider dans ce caractère (mails, citations, groupe, réponses à tes demandes).
- Ce qu'il change vraiment : le **Formateur** te donne +3 d'Influence tant que tu as 21 ans ou moins (et « Pourquoi tu
  joues » le dit) ; avec un **Tacticien**, tes demandes de système et de consignes passent plus difficilement ;
  l'**Exigeant** réagit plus vite à tes écarts (rappel à l'ordre à 2 points au lieu de 3), le **Protecteur** en laisse
  passer plus (4 points). Aucune requête en plus.

### Ton statut au club : Cadre de l'équipe, Pilier, Légende du club
- Après **2 saisons** au même club, tu deviens **Cadre de l'équipe** ; après **4**, **Pilier** ; après **7**,
  **Légende du club** (une saison compte dès 5 matchs joués ; pour une carrière suivie en cours de route, ta date
  d'arrivée au club compte les saisons d'avant). Un transfert remet le compteur à zéro.
- Ton statut pèse dans ton **Influence** (+2, +4, +6), il s'affiche à côté de « Ta place dans l'équipe » avec le
  prochain à venir, et chaque nouveau statut fait un article dans l'édition suivante, des réactions sur Kop et une ligne
  dans Panthéon. Aucune requête en plus.

### Ta place dans l'équipe : ton concurrent au poste, et pourquoi tu joues
- Dans Influence, une nouvelle section **Ta place dans l'équipe**. À gauche, **ton concurrent au poste** : le
  coéquipier qui te dispute ta place sur les 10 derniers matchs du club (titularisations, minutes, note moyenne, buts,
  passes décisives, face à face), où vous étiez tous les deux à chacun de ces matchs, et la hiérarchie du poste (avec le
  nombre de places de titulaire : deux attaquants, deux défenseurs centraux…). À droite, **Pourquoi tu joues** (ou
  « … peu », « … pas ») : ton statut (titulaire, rotation, remplaçant, blessé, mis à l'écart) et ses raisons, chacune
  avec une flèche : tes notes face à ton concurrent, ta forme, tes buts et passes, ta relation avec ton entraîneur, ton
  rôle d'équipe, une blessure, une mise à l'écart, ton arrivée récente, ton âge, ton moral et ta discipline (LifeStyle).
- Tout vient des feuilles de match de la sauvegarde, sans IA ; seuls les joueurs encore au club comptent.
- Le monde le sait : la presse, Kop et le Vestiaire reçoivent ces chiffres (le concurrent reste un coéquipier, jamais un
  ennemi). Quand tu lui prends la place, qu'il te la prend, qu'il quitte le club ou qu'une recrue arrive à ton poste,
  l'édition suivante en parle (au plus une fois toutes les trois semaines, sauf un départ). Aucune requête en plus.

### Le titre fêté dès qu'il est fait (demandé par un joueur)
- Dès qu'un titre, une montée directe ou une relégation directe est **mathématiquement acquis**, LifeLegend l'annonce sans
  attendre la dernière journée : un post de son club (et du compte officiel du championnat pour le titre), le sujet du
  jour des journaux et de Kop (même un jour sans match pour lui, quand un concurrent a perdu), un chapitre de Panthéon
  (le titre n'en refait pas un en fin de saison). Calculé sans IA sur le classement et les matchs qui restent à chacun.
- Prudent : seulement un championnat aller-retour complet au calendrier, pas ceux décidés par des play-offs ou une
  seconde phase (Belgique, Écosse, Danemark, Autriche, MLS, Liga MX) ; une égalité de points encore possible ne compte
  pas. Montée et relégation : les places directes des championnats connus (Angleterre, France, Italie, Espagne,
  Allemagne, Pays-Bas, Portugal) ; ailleurs, le titre seulement.

### Vestiaire et Kop se parlent (demandé par un joueur)
- Tes coéquipiers voient tes posts Kop : dans le groupe, l'un d'eux peut y réagir (une fois par post).
- Une discussion privée sur Kop avec un coéquipier peut continuer dans le groupe du club ou de la sélection, et
  inversement : ses messages privés connaissent la fin du groupe où vous êtes tous les deux.
- La rumeur de transfert qui court sur toi sur Kop : un coéquipier peut te poser la question (personne ne la confirme).
- Ton transfert conclu : le groupe de ton club te dit au revoir.
- Tout passe par les requêtes qui partent déjà (édition, réponse du groupe, message privé) : aucune requête en plus.

### Mails : tu peux écrire le premier
- Un bouton **Nouveau message** sous ton adresse : tu choisis à qui écrire (ton entraîneur, le directeur sportif, ton
  agent, le contact de ton équipementier, le journaliste du journal local ou la rédaction de La Transversale, tes proches
  de LifeStyle), l'objet et ton message. La personne te répond aussitôt dans un nouveau fil, une requête à l'IA par
  message, comme une réponse. Un mail libre ne fait rien décider (les demandes passent par Influence) ; tes mots à un
  journaliste sont notés, comme en réponse.
- Le dossier « Proches » avait une croix pour icône : c'est un cœur.

### Kop : les réponses arrivent une par une
- Après ton post, ta citation ou ta réponse, les réponses n'apparaissent plus toutes d'un coup : elles arrivent une à
  une (une à deux secondes d'écart), avec « Quelqu'un écrit… » en attendant, et le compteur de réponses monte avec elles.
- Le bouton des émojis est aussi dans la fenêtre « Citer » (son clavier s'ouvre au-dessus de la fenêtre ; Échap le
  referme d'abord, puis la fenêtre).

### L'agent vise les clubs où tu serais titulaire (demandé par un joueur)
- Ta **place de titulaire** chez chaque club se calcule sur les feuilles de match de la sauvegarde : ton poste, tes
  notes, celles des titulaires à ton poste là-bas (chaque note lue par rapport à la moyenne de son match : les matchs
  simulés par le jeu notent plus bas que les tiens), corrigées du niveau du club. Un club qui n'aligne pas ton poste
  est écarté. Peu de matchs : estimation prudente.
- « Où demander ton transfert » et « Réorienter une offre » choisissent, dans chaque niveau, le club où tu serais le
  plus sûrement titulaire, et l'affichent (« Place de titulaire : 78 % »). Ton agent cite ces clubs dans ses mails.

### LifeStyle : le monde et le club réagissent
- **Le monde réagit** : ce qui se voit de ta vie (un achat voyant, un don, un podcast, un documentaire, des
  photos d'une soirée, une enquête sur un pari) devient un fait de l'édition suivante, et les journaux et Kop peuvent en
  parler, sans requête en plus. Une belle voiture achetée pendant une mauvaise série peut agacer des supporters. Le
  vestiaire se souvient de la soirée chez un coéquipier ou du dîner chez lui.
- **Le club aussi** : un écart qui s'est vu, ou une Discipline sous 35, compte comme un écart de conduite. Rappel à
  l'ordre de ton entraîneur, puis mise à l'écart d'un ou deux matchs (écrite dans le jeu par le bouton de Mails, comme
  avant), avec des mails qui parlent de ton comportement en dehors du terrain. L'historique des décisions dit ce qui
  s'est su et quand le club réagit.
### LifeStyle : les décisions
- **Les décisions** : ta vie hors du terrain te demande des choix. 37 situations : la vie de tous les jours
  (une soirée la veille d'un match, un cousin qui a besoin d'argent, un podcast, l'anniversaire d'un parent…), de grands
  tournants (un club qui te contacte en secret, un documentaire, un proche à l'hôpital, un placement risqué…), des
  tentations (un pari, une nuit trop arrosée) et leurs suites (un prêt remboursé… ou pas, des photos qui circulent).
  LifeLegend choisit le moment, les personnes, les réponses et leurs effets chiffrés ; l'IA n'écrit que le texte, dans la
  requête d'édition qui part déjà (aucune requête en plus). Sous chaque réponse, des indices sans chiffres ; après ton
  choix, les chiffres. Sans réponse avant ta synchro suivante, la réponse la plus passive s'applique. Rythme rare,
  normal ou intense (Réglages › Le monde), deux décisions au plus en attente, un compteur sur l'icône de LifeStyle.

### LifeStyle : un nouvel espace
- **Un nouvel espace, LifeStyle** : sa vie hors du terrain, sans requête à l'IA. Quatre pages : Ma vie, Décisions,
  Fortune, Proches. En clair avec le thème clair.
- **L'argent** : propre à LifeStyle, jamais écrit dans la sauvegarde. Au départ, ce qu'il a mis de côté depuis ses
  débuts (estimé) ; ensuite son salaire et ses contrats d'équipementier, jour de jeu après jour de jeu, primes comprises,
  moins son train de vie (loyer tant qu'il n'a rien acheté, entretien de ce qu'il possède).
- **La boutique** : logements, voitures et montres aux vraies marques, vacances pendant la trêve, cadeaux à ses proches,
  dons et fondation. Les gammes s'ouvrent avec son salaire ; on peut revendre.
- **Trois jauges** : Moral, Discipline, Vestiaire, tirées de la sauvegarde (forme, temps de jeu, résultats, blessure,
  sanctions du club) et de sa vie (logement, proches, argent). Elles comptent un peu dans l'Influence (±8 au plus) ;
  ses dons, dans son image dans la presse.
- **Ses proches** : famille et ami d'enfance inventés une fois, renommables ; son ou sa partenaire, s'il l'ajoute.
- Réglages › Le monde : LifeStyle se met en pause, et le rythme des futurs événements se choisit (rare, normal, intense).

## 1.3.0 — 2026-11-25

### Langues
- **Le russe** (demandé par un joueur) : septième langue de LifeLegend, pour l'interface (1 898 textes), les textes
  écrits sans IA (posts des clubs, mails du club et des équipementiers, brief du matin) et tout ce que l'IA écrit
  (journaux, Kop, Vestiaire, conférences de presse). Le russe a trois formes au pluriel (1 матч, 2 матча, 5 матчей) :
  LifeLegend les gère maintenant. Postes en abréviations russes (ВР, ЦЗ, ОПЗ, ЦФ…). Traduction à relire par un
  russophone avant la sortie.
- **Le vietnamien** : huitième langue, de la même façon (interface, textes écrits sans IA, ce que l'IA écrit).
  Pas de pluriel en vietnamien ; postes avec les sigles anglais, comme dans les jeux de foot au Vietnam.

## 1.2.0 — 2026-11-23

### Influence
- **Le style de jeu** (demandé par des joueurs) : Influence montre les 7 consignes de ton entraîneur, celles de l'écran
  du jeu « Plan de jeu › Tactiques définies » (style offensif, construction, zone d'attaque, placement, style défensif,
  zone de pressing, pressing constant), et tu peux lui en proposer d'autres. Plus tu en changes, plus c'est dur à
  obtenir ; il répond dans Mails. Acceptées, et avec « Influence : effets réels dans le jeu » coché, elles sont écrites
  dans ta sauvegarde (jeu fermé, copie gardée) et le plan de jeu les affiche quand tu relances (vérifié dans Football
  Life 2027). Quand le jeu les a gardées, la presse et les supporters peuvent remarquer le changement, sans jamais
  révéler ta demande.
- **Le style de jeu s'écrit aussi dans une sauvegarde agrandie** (GigaPack, FL Mod Studio) : c'est la première
  écriture permise dans ce genre de sauvegarde. Essayé en jeu sur le GigaPack de Matozanato : le plan de jeu affiche le
  nouveau style, et la sauvegarde du jeu le garde. La formation, les transferts et les offres redirigées y restent en
  lecture seule.

### Relation avec le club
- **Les mises à l'écart comptent dans le jeu** : quand ton club te sanctionne pour tes propos (1 match, puis 2 en cas
  de récidive), le bouton « Appliquer dans le jeu » sous son mail écrit une vraie suspension dans ta sauvegarde, au même
  endroit que le jeu après un carton rouge (jeu fermé, copie gardée). L'écran Composition affiche « Suspendu », tu n'es
  pas retenu, et le jeu décompte les matchs tout seul. Essayé en jeu dans Football Life 2027 (GigaPack). Une suspension
  plus longue déjà en cours (vrai carton rouge) est gardée. Ça marche aussi dans une sauvegarde agrandie (GigaPack, FL
  Mod Studio). Jusqu'ici, après le rappel à l'ordre, l'ambiance se tendait seulement : aucune sanction n'était écrite.
- Tant que tu es suspendu, le calendrier du menu du jeu montre chaque match en double : c'est l'affichage du jeu, le
  même après un vrai carton rouge.

### Kop
- **Des posts plus longs** (demandé sur Discord) : un post, une réponse ou le commentaire d'une citation peut faire
  1 000 caractères, au lieu de 280. Les supporters et les comptes qui te répondent lisent ton texte en entier.

### IA
- **Plus de fournisseurs** : Mistral AI, DeepSeek, xAI (Grok) et Cerebras rejoignent la liste des réglages, avec leurs
  modèles du moment.
- **Des modèles à jour** : GPT-6 chez OpenAI (6.2 Sol par défaut, 6.2 Astra, 6.1 Terra, 6 Luna pour les tâches
  courtes), Claude Fable 5.2 chez Anthropic (Sonnet 5.5 est maintenant proposé d'office), Llama 3.3 70B chez Groq, et
  deux modèles Gemini gratuits de plus à choisir (Gemini 4 Hydrogen, 3.8 Flash). Rien ne change pour qui a déjà choisi
  son modèle.
- **La liste des modèles vient du fournisseur** : « Actualiser la liste », sous le champ Modèle, demande au fournisseur
  ses modèles du moment avec ta clé (seulement ceux qui écrivent du texte : ni image, ni voix). LifeLegend le fait aussi
  tout seul à l'ouverture des réglages, une fois par semaine, si une clé est enregistrée. Un nouveau modèle sorti après
  cette version apparaît donc sans attendre la suivante.

### Mises à jour
- **Les nouveautés à chaque mise à jour** : à la première ouverture après avoir installé une nouvelle version, une
  fenêtre montre en quelques lignes ce qui change (et toutes les versions sautées, s'il en a manqué). Elle ne s'ouvre
  qu'une fois ; « Voir les nouveautés » la rouvre dans Réglages › À propos. Une nouvelle installation ne la voit pas.

### Corrigé
- **Des matchs sans compétition** : la table des compétitions de la sauvegarde a des places vides au milieu, et
  LifeLegend s'arrêtait à la première. Dans une sauvegarde du GigaPack, 48 245 matchs sur 59 664 restaient sans
  compétition, dont tous ceux du joueur (EFL League Two) : « Mes matchs » de Scoreline était vide, et son championnat
  manquait. Même souci, moins grave, dans une sauvegarde du jeu sans modules (2 958 matchs sur 10 289). LifeLegend saute
  maintenant les places vides : Scoreline montre ses matchs, et toutes les ligues du GigaPack (405 compétitions au lieu
  de 61).
- **Les notes des matchs au dixième près** : LifeLegend lisait la note de chaque joueur sans son dernier bit et
  l'arrondissait au demi-point (5,8 dans le jeu devenait 6,0). Il la lit maintenant comme le jeu, au dixième : les 22
  notes d'un écran de fin de match tombent juste. Ça vaut pour Scoreline, tes statistiques, l'équipe type de la journée,
  les trophées et ce que racontent les journaux et les supporters. Les matchs déjà joués sont corrigés à la synchro
  suivante. Les modules qui changent le calcul des notes (comme fair_rating) sont donc suivis aussi.
- **Les effectifs dans les sauvegardes du GigaPack** : Influence montrait le joueur seul sur le terrain, sans un
  coéquipier. Dans ces sauvegardes, le numéro interne de chaque joueur de l'effectif est marqué « vide » (seul le joueur
  créé en a un), et LifeLegend arrêtait la liste à la première place « vide » : 1 839 effectifs sur 4 096 étaient vides
  ou coupés, dont celui du joueur. La liste s'arrête maintenant à la première place sans joueur. Ça rend aussi leurs
  joueurs à Scoreline, au Vestiaire, aux sélections et au suivi des transferts (sans faux transfert à la synchro
  suivante : vérifié). Rien ne change pour une sauvegarde normale ou FL Mod Studio.
- **Les écussons et logos des packs installés en fichiers libres** (le GigaPack de Matozanato, tout pack déclaré dans
  le sider.ini de Football Life) : LifeLegend ne les cherchait que dans les archives du jeu. Sur une carrière avec le
  GigaPack, 133 clubs sur 490 (dont celui du joueur) et 8 compétitions sur 56 restaient sans écusson. Les dossiers de
  Sider sont maintenant lus en premier, dans leur ordre de priorité, comme le fait le jeu ; et un écusson déjà extrait
  est relu quand un pack le remplace ou le met à jour.
- **Le logo de toutes les ligues dans Scoreline** : seules les compétitions avec un compte sur Kop avaient leur logo.
  Une ligue ajoutée par un pack (Bahreïn, Inde, Algérie, Angola…) n'a aucun club connu de LifeLegend, donc pas de
  compte, et restait sans logo (18 ligues sur 61 avec le GigaPack). Chaque compétition a maintenant le sien, même deux
  ligues au même sigle (« BPL » : Bahreïn, Bangladesh, Botswana).
- **Un compte Kop par ligue, même quand deux ligues ont le même sigle** : le pseudo inventé d'une compétition sans compte
  officiel est son sigle, et deux ligues pouvaient tomber sur le même (@SPL_officiel réunissait la Syrie et Singapour,
  22 équipes sous le nom de la Syrie). Chacune a maintenant le sien (@SyrianPL_officiel, @SingaporePL_officiel), et les
  posts déjà publiés suivent.

### Synchro
- **« Google est lent en ce moment : la synchro continue. »** Quand une étape dure bien plus que d'habitude (deux fois
  sa durée habituelle, apprise sur tes dernières synchros), la barre de progression le dit : c'est le fournisseur d'IA
  qui est lent, LifeLegend n'est pas bloqué.
- **Une IA figée ne bloque plus la synchro** : si le fournisseur ne renvoie plus rien pendant 5 minutes, LifeLegend
  coupe la requête et passe au modèle suivant (et sans modèle qui réponde, les discussions sur Kop sont sautées :
  l'édition est publiée sans elles). Avant, la synchro pouvait attendre sans fin.

Aucune requête d'IA en plus par synchro (la réponse de l'entraîneur est une requête, seulement quand tu fais la demande).

## 1.1.1 — 2026-11-16

### Corrigé
- **Les carrières faites avec FL Mod Studio et un joueur créé** : la 1.1.0 disait « la fiche de ton joueur est
  introuvable ». Le jeu donne à ce joueur un identifiant particulier (0x80000000), que LifeLegend refusait ; il est
  maintenant reconnu, avec ses matchs, ses buts et ses passes.
- **« Invalid time value » à chaque synchro** (vu sur PES 2021) : la date de la sauvegarde suit la langue du jeu
  (23/11/2021, 11/23/2021 ou 2021/11/23) et LifeLegend ne lisait que le premier format. Les trois sont lus, et sans
  date lisible la synchro prend le dernier match joué ou le début de ta carrière au lieu de planter.

### Ta blessure compte
- Blessé pendant un match, tu n'étais le sujet de personne : l'édition parlait du match et c'est tout. Maintenant, La
  Transversale consacre un article à ta blessure (le temps d'indisponibilité, les matchs que tu vas manquer), ton
  entraîneur ou le médecin du club t'écrit, le Vestiaire te souhaite un prompt rétablissement, les supporters s'inquiètent
  sur Kop, le blog en parle ; tant que tu es indisponible, personne ne t'attend au match suivant, et ton retour est
  salué. Le jeu ne dit pas de quelle blessure il s'agit : personne ne l'invente.

### Kop
- **Les emojis** : le clavier du Vestiaire (catégories, couleur de peau, récents) sous le champ de post et sous tes
  réponses.

### Mises à jour
- **Une nouvelle version ne passe plus inaperçue** : à l'ouverture, une petite fenêtre en bas à droite annonce la
  dernière version publiée sur GitHub, avec le lien pour la télécharger. « Plus tard » la ferme jusqu'à la prochaine
  ouverture ; « Ne plus me prévenir pour cette version » attend la suivante. LifeLegend ne demande à GitHub que le
  numéro de la dernière version, et la case se décoche dans Réglages › À propos.

Aucune requête d'IA en plus par synchro.

## 1.1.0 — 2026-11-16

### Ta carrière racontée autrement
- **Un rival** : un joueur de ton championnat, d'un autre club, à ta ligne, avec des chiffres proches, choisi pour la
  saison. La Transversale publie « le duel » (vos deux visages), Kop débat « lui ou toi ? », le Vestiaire en parle quand il
  brille ou joue contre vous, et Scoreline a un onglet Rival sur ta page.
- **Les derbys** (Nancy–Metz, PSG–OM, Lyon–Saint-Étienne, Liverpool–Everton, Real–Atlético, Milan–Inter… et deux clubs
  de la même ville) : l'avant-match du derby, banderoles et chants sur Kop, le Vestiaire qui le vit, le récit qui dit ce
  qu'il signifie.
- **Les retrouvailles avec un ancien club** : « le retour » dans La Transversale, un ancien coéquipier encore là-bas et
  les supporters de ton ancien club sur Kop, l'accueil selon ton passage là-bas.
- **Le joueur du mois de ton club, élu par les supporters** : un sondage du compte officiel du club chaque mois ; ta
  victoire entre au Panthéon et sur ta page Scoreline.
- **Ton chant de supporters** : quand tu deviens le chouchou (triplé, but dans un derby gagné, vote des supporters, trois
  matchs de suite avec un but), les supporters t'inventent un chant, présenté sur le blog et chanté sur Kop.
- **Les rumeurs reprises par la presse** : La Transversale reprend une piste sérieuse ou une vraie offre, et ton agent
  t'écrit pour confirmer ou démentir.
- **L'interview exclusive** : environ une fois par mois, un journaliste te demande un entretien par mail, avec quatre
  questions ; ta réponse devient un long article « L'entretien », tes mots tels quels.

### Partager et comparer
- **Partager en image** un article, un post Kop ou une carte de Scoreline : l'image est copiée, prête à coller sur X ou
  Discord, avec « LifeLegend » en petit dans un coin ; « Enregistrer » la garde en PNG.
- **Le comparateur de Scoreline** : toi contre n'importe quel joueur des grands championnats, des coupes d'Europe ou de
  tes compétitions, la saison côte à côte.

### Quand l'IA ne répond plus
- **La synchro de secours** : quand le quota gratuit du jour est épuisé, la synchro garde tout ce qui se fait sans IA
  (scores, Scoreline, posts officiels, mails) au lieu de tout perdre ; la synchro suivante rattrape les articles.

### Compatibilité
- **Les sauvegardes agrandies par des modules du jeu** (les modules Lua de FL Mod Studio, le GigaPack de Matozanato…)
  sont lues : ces modules déplacent les tables de la sauvegarde, et LifeLegend y voyait 0 match, 0 but et « rien de
  nouveau ». Il les retrouve maintenant à leur nouvelle place. Sur une sauvegarde de ce genre, LifeLegend n'écrit pas
  (Influence, réorientation d'offres) : il le dit, et rien n'est modifié.

### Langue
- **Les questions des journalistes en conférence de presse** arrivaient encore en français pour un joueur réglé dans une
  autre langue. La demande envoyée à l'IA contenait des repères français (rôles des journalistes, une règle sur le
  « vous », et des valeurs comme « extérieur », « défenseur central », « à 19h (le soir) », la forme « VVNDV ») : tout
  part maintenant dans la langue de l'IA, pour toutes les demandes.

Aucune requête d'IA en plus par synchro ; seule l'interview en utilise une, quand tu y réponds (à la place de la réponse
au mail). Une édition a au plus deux articles spéciaux sur ton club (derby, retrouvailles, rumeur, duel), pour garder la
place des éditos.

## 1.0.1 — 2026-11-14

### Langue
- **Les textes de l'IA restent dans la langue choisie.** Réglé en anglais (ou dans une autre langue que le français),
  des articles, des posts Kop, des réponses ou le Vestiaire pouvaient revenir en français, surtout après quelques
  échanges. La consigne de langue accompagne maintenant chaque requête, les indications données à l'IA ne sont plus en
  français, et une réponse revenue en français est redemandée une fois (une requête de plus, seulement dans ce cas). La
  dictée vocale ne traduit plus en français.

### La Transversale
- **Deux éditos par édition**, sur deux championnats différents : ceux dont le journal n'a pas parlé depuis le plus
  longtemps (le tien compris), avec un sujet qui change (titre, places européennes, maintien, buteurs). Chaque édito
  entre dans la rubrique de son championnat.
- **Nouvelles vignettes** : fond sobre, liseré aux couleurs des clubs, score dans un cadre net (plus d'écussons floutés).
- **La vignette d'un joueur refaite** : son visage net, l'écusson de son club en filigrane et, sur les grandes
  vignettes, son nom en titre.

### Réglages
- **Vérifier les mises à jour** (Réglages › À propos) : LifeLegend regarde la dernière version publiée sur sa page
  GitHub, seulement quand tu cliques.

## 1.0.0 — 2026-11-10 · première version publique

### Deux sites renommés
- **MailBox devient Mails** et **Huddle devient Vestiaire**, partout, textes déjà écrits compris.

### La Transversale
- **Un journal du football mondial** : une rubrique par compétition, le football ailleurs (grands championnats,
  coupes d'Europe), et chaque édition un article sur la vie d'un championnat (course au titre, maintien, buteurs).
- **Le fil du mercato** : tous les transferts lus dans la sauvegarde, par jour, avec filtres et récapitulatif par club.
- **Le classement de puissance** des grands championnats, et **les équipes types du mois et de la saison**.
- **Le footballeur de l'année du jeu**, lu dans la sauvegarde.
- **Plus de vie autour des matchs** : la conférence de presse à chaque match de ton club, un article d'après-match qui
  tourne (analyse tactique, « Le Débrief », regard du consultant), la conférence d'avant-match ; deux résumés de
  matchs du monde au plus par édition, les autres compétitions dans un article commun.
- Les règles du journal sont vérifiées par le code (ordre des buts, scènes inventées, noms) avant publication.

### Kop
- **Plus de monde et plus de vie** : consultants, compte de mèmes (Héros du Gazon), deuxième journaliste, supporters
  qui racontent leur déplacement ; prénoms du pays du club de chaque compte ; le football mondial et les tendances du
  mercato dans les tendances.
- **Les sondages** : 2 à 4 choix, les supporters votent.

### Vestiaire
- **Un vrai vestiaire** : ceux qui ont marqué ou brillé parlent, chacun avec sa façon d'écrire ; un sujet de vie de
  vestiaire à chaque édition ; l'heure des messages et des réactions emoji. Les joueurs parlent librement de leurs
  jeux vidéo et de leurs crampons.

### Mails
- **Négocier avec ton agent** : trois questions toutes prêtes sous son mail quand une offre attend dans le jeu.
- **Objectifs personnels** fixés par ton entraîneur en début de saison et à ton retour de blessure, suivis dans ta
  sauvegarde, avec un bilan en fin de championnat (onglet « Objectifs » du Dossier de carrière).
- **Relation avec le club** : ce que tu dis de ton coach, de tes coéquipiers et de ton club en conférence de presse, sur
  Kop et dans le Vestiaire compte. Rappel à l'ordre, puis une ambiance de plus en plus tendue (onglet « Relation »). Aucune
  sanction n'est encore écrite dans le jeu.
- **Influence** : la formation obtenue de ton entraîneur, écrite dans ta sauvegarde, est vérifiée dans Football Life 2027
  (le plan de jeu l'affiche et le match la joue) ; le transfert reste expérimental.

### Interface
- **Thème sombre partout**, et les **couleurs du thème au choix** (cinq palettes et un nuancier) dans Réglages ›
  Apparence. Nouvelle page Réglages.
- **Vignettes d'articles cohérentes** : ton visage quand l'article parle d'abord de toi.
- **Logos des compétitions** : les vrais logos de Football Life sont gardés.
- **Signaler un problème** (Réglages › À propos) : un fichier texte à relire puis envoyer soi-même, sans clé d'IA,
  adresse e-mail ni textes personnels.
- Réglages simplifiés : « Biographie » et « Ma vie » deviennent « Ton histoire ».
- **Noms des sites en capitales** (LA TRANSVERSALE., KOP., MAILS.…), avec un point de la couleur du site ; l'onglet du
  haut ne répète plus le nom. **Barre de navigation noire.**
- **Scoreline a un vrai thème clair**, et la **frise de tes matchs** (écusson, note, buts ; un clic affiche le match)
  remplace le terrain des postes quand tu joues à un seul poste.
- **Animation d'ouverture** au tout premier lancement, à revoir dans Réglages › À propos (réalisée avec Profounder).
- **Premier lancement** : pendant les étapes de démarrage, le bouton de synchro ramène aux étapes au lieu d'échouer.

### Corrections et sécurité
- **Kop** : les discussions sous les posts disparaissaient quand l'IA inventait un compte.
- **Écriture dans la sauvegarde** : si Windows ne dit pas si le jeu est ouvert, LifeLegend n'écrit plus rien.

## 1.0.0-beta.2 — 2026-11-05 · version testeurs

### Corrections
- **Changement automatique de modèle** : avec Google, LifeLegend n'essayait que deux modèles et affichait ensuite l'erreur
  du premier, comme si aucun autre n'avait été tenté. Il essaie maintenant cinq modèles gratuits et dit combien ont répondu non.
- **Quota du jour épuisé** : ce n'est plus présenté comme un souci passager. Le message dit que le quota se renouvelle
  chaque jour et mène aux réglages de l'IA.

## 1.0.0-beta.1 — 2026-11-05 · version testeurs

### Nouvelle interface
- **Tout est refait, site par site** : La Transversale, L'Écho des Chardons, Kop, MailBox, Huddle, Scoreline et Panthéon,
  dans un même cadre avec le menu à gauche. Le bouton doré lance la synchro.
- **Charte commune** : noir et or, une seule police (Manrope), mêmes tailles, arrondis et boutons partout. En thème clair,
  le blanc est adouci.
- **MailBox** : nouvelle boîte de réception, Dossier de carrière et Influence.
- **Visages** : les joueurs et les entraîneurs ont leur visage, lu dans le jeu du joueur.
- **Offres d'équipementier** : les marques du jeu proposent un contrat dans MailBox, sans requête à l'IA lors de la synchro.

### Corrections
- **« de Ilan », « de AS Nancy »** : les textes français écrivent maintenant « d’Ilan Morel », « de l’AS Nancy Lorraine »
  et « du FC Metz », dans l'interface comme dans les posts automatiques.
- **Écriture dans la sauvegarde pendant que le jeu tourne** : le contrôle « le jeu est ouvert » ne reconnaissait que
  `PES2021.exe`. Il reconnaît maintenant Football Life (`FL_2027.exe`…).
- **Football Life 2027 partout** : le premier écran, les réglages, les messages, les consignes à l'IA et les modes
  d'emploi parlent du bon jeu et du bon dossier (`Documents\SPGAME\Football Life\2027\save`). Les vidéos de Football
  Life dans le dossier des captures sont reconnues.

### Nouveautés
- **Rubrique « Compétitions » dans La Transversale** : une entrée dans le menu du journal et une section sur la une,
  pour chaque compétition de son club : le classement, les derniers résultats, les prochains matchs et les articles qui
  racontent la compétition entière.
- **Sauvegarde verrouillée** : sans la clé de Football Life 2027, LifeLegend le dit clairement, à la première ouverture
  comme dans les réglages : ce qui manque, un bouton vers la page de PES Smoke Patch où la télécharger, et un autre pour
  l'ajouter. Si la clé n'ouvre pas la
  sauvegarde, il le dit aussi, et une synchro qui échoue pour cette raison mène directement au bon réglage.
- **Huddle**, le groupe de discussion privé de son club, un nouveau site dans le menu du haut : les joueurs de
  l'effectif, l'entraîneur et un staff inventé (adjoint, préparateur physique, kiné, intendant), toujours le même pour
  un club. Les arrivées et les départs s'affichent d'après la sauvegarde, et l'intendant annonce le prochain match, sans
  IA. Chaque édition y ajoute quelques messages, dans sa requête habituelle et relus par la vérification des faits. Il
  peut écrire dans le groupe : un à trois membres répondent, au modèle léger, avec une requête seulement à ce moment-là.
  Rien de ce qui s'y dit ne part vers la presse ni vers Kop. Quand il change de club, il quitte le groupe et rejoint
  celui du nouveau club ; l'ancien reste à relire. Convoqué en sélection, il rejoint aussi le groupe de sa sélection
  (joueurs de la liste, sélectionneur, staff), qui parle quand la sélection fait l'actualité. Hors de la liste, il en
  sort ; rappelé, il y revient.
- **La Transversale suit aussi les compétitions**, plus seulement le joueur et son club. Chaque article a maintenant
  son point de vue : son club et lui, ou la compétition tout entière, où les autres clubs sont les personnages. Nouveau
  rendez-vous, **« Le tour des terrains »**, tenu par une nouvelle plume de la rédaction (Nadia Castelli, rubrique
  compétitions) : la dernière journée de championnat de terrain en terrain, la coupe qui vient de se jouer, ou la
  prochaine journée avant un match. Le code calcule ce qui fait l'actualité (course au titre, relégation, séries,
  plus gros score, surprise, affiche à venir) et donne son sujet à la chronique, à tour de rôle. Une relecture renvoie
  un de ces articles s'il cite trop peu d'autres clubs ou revient sans cesse au sien. Après un match, l'analyse
  tactique entre dans la rotation du quatrième article. Aucune requête ni aucun mot de plus par édition.
- **Fenêtre de configuration** à la première ouverture : sa sauvegarde (le joueur déjà créé dans le jeu et sauvegardé),
  sa clé d'IA, puis, s'il veut, le choix entre un joueur créé et un joueur réel, et la **biographie** de son joueur (sauf joueur réel). Elle part dans la première synchro, sans requête de plus : la presse
  le présente ainsi dès la première édition, La Transversale fait son portrait et Panthéon en tire le premier chapitre
  de sa page. Si la synchro échoue, elle est gardée pour la tentative suivante. Une nouvelle carrière choisie plus tard
  repasse par cette étape, et la biographie reste modifiable (Réglages, ou « modifier » dans Panthéon).
- **Messages privés sur Kop** : une entrée « Messages » et un bouton enveloppe sur les profils, pour écrire à ses
  coéquipiers et aux supporters vus sur Kop (pas à la presse ni aux comptes officiels). L'IA répond seulement quand il
  écrit, au modèle léger, sans le dossier de l'agent : un coéquipier ne sait rien de ses négociations, un supporter ne
  sait que ce qui est public. Après un match, un message peut aussi arriver tout seul (un but, une passe décisive, une
  défaite où il a été mauvais), écrit sans IA, un tous les 14 jours au plus. Rien de ce qui se dit là ne part dans
  l'édition. Si la réponse échoue, « Réessayer » la redemande sans renvoyer son message.
- **Conseils du coach à l'entraînement** dans MailBox : au plus un par mois, quand ses derniers matchs et son programme
  montrent un point faible (la finition d'un attaquant qui ne marque plus, l'endurance s'il sort tôt, les passes d'un
  milieu sans passe décisive, le repli d'un défenseur si l'équipe encaisse, le domaine clé de son poste si ses notes
  baissent, l'endurance si sa forme chute). Pas de reproche s'il vole, à 7,5 de moyenne ou plus. Il répond « Suivre son conseil » ou « Pas
  cette fois », et c'est la sauvegarde qui tranche : si la barre monte dans les 3 semaines, le conseil est suivi, sinon
  non, même s'il avait dit oui. La presse et le vestiaire peuvent en parler. Aucune requête de plus à l'IA.
- **« Le Débrief »**, l'émission de débat d'après-match de La Transversale : la transcription du plateau (l'animateur,
  deux ou trois consultants et un invité du jour, tous inventés, jamais de vraies personnes), une intervention par paragraphe avec le nom en
  gras. Après un match, le quatrième article de l'édition tourne entre le regard du consultant, l'édito et le débat,
  dans la même requête que les autres articles.
- **Rumeurs mercato** sur Kop : trois comptes « insider » (Mercato Secret, Inside Football, The Scoop) parlent de lui,
  avec une étiquette de fiabilité fixée d'après la sauvegarde : « Très fiable » pour une vraie offre en cours,
  « Piste sérieuse » pour un club qui le suit vraiment (liste cachée du jeu), « Invérifiable » pour une spéculation
  près du mercato. L'étiquette passe à « Officiel » s'il signe dans ce club, à « Démenti » quand le mercato ferme
  sans ce transfert, et la presse s'en souvient. Une rumeur au plus par édition, sans requête de plus à l'IA.
- **Sélection nationale** : quand sa sélection joue dans les 14 jours et qu'il n'est pas dans le groupe, la presse et
  les comptes « insider » de Kop se demandent s'il sera appelé (une fois par match) ; chaque nouvelle liste est
  annoncée par le compte officiel de la sélection sur Kop, lui en tête s'il y est, et la presse réagit (convocation
  ou oubli). La toute première convocation, qui n'était pas repérée quand il n'avait encore aucune sélection, l'est
  maintenant et ouvre un chapitre du Panthéon.
- **Bilan de saison** : quand son championnat se termine, La Transversale sort un numéro spécial (bandeau sur la
  une) : la saison du championnat, la saison en chiffres et les trophées, l'édito de la saison, la saison de son club
  et la sienne avec sa note. Le bilan de Scoreline devient une rétrospective : son meilleur match, ses matchs mois
  par mois, les trophées du championnat et l'équipe type de la saison.
- **Notoriété** (Scoreline › Joueur) : ses abonnés Kop, sa valeur marchande (quand la sauvegarde la donne) et son image
  dans la presse sur 100 au fil des synchros, en courbes avec infobulle. Elle est calculée sans IA : la place que les
  journaux lui donnent (articles de leurs 3 dernières éditions), sa forme (notes des 5 derniers matchs), ses buts et passes, ses titularisations et l'humeur des supporters à son égard.
- **Récompenses**, calculées sur les notes du jeu (aucune IA) : l'équipe type de chaque journée de son championnat
  (en 4-3-3) et son joueur de la journée, publiés par le compte officiel du championnat sur Kop ; le classement des
  meilleurs joueurs à la note moyenne (Scoreline › Compétitions › Meilleurs joueurs) ; en fin de saison, les trophées
  (meilleur joueur, buteur, passeur, gardien, équipe type de la saison). Scoreline montre l'équipe type de la dernière
  journée ; la presse en parle quand il y figure ; le Panthéon garde ses distinctions individuelles.
- **Panthéon**, l'encyclopédie de ce monde : la page du joueur, comme dans une encyclopédie en ligne. Infobox (âge,
  taille, pied, poste, club, arrivée, contrat, valeur, sélection, parcours en club), sommaire, statistiques par saison,
  club et compétition avec le total de carrière, palmarès, et les derniers articles qui parlent de lui (un clic ouvre
  l'article). La biographie avance par chapitres, écrits par l'édition seulement quand la carrière a un vrai événement
  (ses débuts, premier match ou premier but dans un club, transfert, prolongation, trophée, palier, fin de saison) et
  relus par la vérification des faits : aucune requête de plus à l'IA.
- **SP Football Life 2027** : le jeu est trouvé tout seul (installé dans `C:\Games`, `C:\Program Files`…), avec sa base
  de joueurs et ses écussons ; ses carrières sont cherchées dans `Documents\SPGAME\Football Life\2027\save`, son
  nouveau dossier de sauvegardes. Football Life 2027 chiffre ses sauvegardes avec sa propre clé : LifeLegend ne la
  fournit pas, le joueur l'ajoute dans Réglages › Sauvegarde (« Ajouter une clé de sauvegarde… », un fichier de
  64 octets, gardé sur son PC). Une sauvegarde réécrite par LifeLegend garde la clé de son jeu. Sans la clé, la
  carrière apparaît comme illisible, avec la marche à suivre. Vérifié sur une copie d'une carrière Football Life 2027 :
  lecture complète, 100 % des joueurs reconnus, une synchro entière, réécriture identique à l'octet près.
- **Influence** (MailBox › Carrière › Influence) : une jauge de 0 à 100 calculée sur la sauvegarde (titularisations
  depuis l'arrivée au club, forme, ancienneté, rôle d'équipe du jeu, bilan des demandes), et des demandes avec leurs
  chances : changer le plan de jeu (à l'entraîneur), recommander une recrue, demander un départ, retenir un
  coéquipier, parler de son avenir (à la direction sportive). L'app décide, la réponse arrive dans MailBox (écrite
  par l'IA, ou toute prête sans IA), et la presse et Kop remarquent les effets sans révéler les demandes privées.
- **Effets réels dans le jeu** (expérimental, désactivé par défaut : Réglages › Ta sauvegarde) : une formation
  acceptée s'écrit tout de suite dans la sauvegarde (tactiques du club et de l'entraîneur) ; un transfert accepté
  attend l'ouverture du mercato, comme dans le jeu (effectifs, numéros de maillot et nombre de joueurs des deux
  clubs). Jeu fermé, copie de sécurité, relecture ; à la synchro suivante, LifeLegend vérifie que le jeu a gardé la
  décision. Vérifié en jeu sur la carrière de référence (le 4-4-2 joué et gardé, une recrue dans l'effectif), puis
  sur une nouvelle carrière (une recrue gardée par les sauvegardes du jeu, un match et dix jours plus tard). Le
  transfert s'accompagne du message du jeu : « Arrivée d'un nouveau » pour une recrue, « Départ d'un joueur » pour un
  coéquipier qui part. « Infos marché transferts » reste celui du jeu, qui choisit seul les transferts qu'il y montre.
- **Recommander une recrue par poste** : on choisit le poste à renforcer (poste officiel du jeu, lu dans sa base) ;
  LifeLegend dit combien le club a de joueurs à ce poste et propose ceux qui sont à portée, avec leurs chances. Un
  poste où le club manque de monde rend la recrue plus facile à obtenir, un poste déjà fourni la rend plus difficile.
  En début de saison (moins de 3 matchs joués par son club), le temps de jeu d'un joueur ne compte pas encore, et
  quand aucune recrue n'a de bonnes chances, les meilleures sont proposées quand même plutôt qu'une liste vide.
- **Entraînement** (Scoreline › Joueur) : les réglages de l'écran Entraînement du jeu, lus dans la sauvegarde
  (points par domaine sur 6, geste technique et nouveau poste en cours, points restants). Les rédacteurs en parlent
  de temps en temps, et le jour où le geste travaillé est appris, c'est une édition. Les 41 gestes du jeu portent le
  nom que leur donne le jeu, dans chaque langue, et les 13 postes aussi (d'Avant-centre à Gardien, dans l'ordre de la
  fiche du joueur ; vérifié en jeu sur Second attaquant et Milieu offensif).
- Formations proposées tirées de la base du jeu, sous le nom qu'affiche le plan de jeu (« 4-2-2-2 », avec le nom
  courant « ≈ 4-4-2 » quand il diffère).

### Changements
- **Réponses plus légères dans Huddle et les messages privés** : elles n'envoient plus le détail des matchs des autres
  clubs ni les comptes officiels, soit à peu près deux fois moins de faits à chaque réponse. Le quota dure plus longtemps.
- **La Transversale** : des articles de longueurs variées dans chaque édition, au lieu de quatre longues lectures.
  Une longue lecture (environ 4 min, le récit du match ou la chronique) ; la conférence de presse et l'analyse
  tactique en format moyen (environ 2 min), même en ouverture ; les autres en formats moyens et brèves (environ
  1 min), en alternance d'une édition à l'autre. Presque deux fois moins de texte à écrire : la synchronisation est
  plus rapide.
- **Moins de requêtes à l'IA par synchronisation** (le quota gratuit de Gemini est de 20 par jour) : un article n'est
  plus renvoyé à son auteur pour quelques mots de moins (il passe à 60 % de son format) ; les articles à reprendre
  (clichés, copie, ouverture interdite, vraiment trop courts) partent ensemble, en une seule requête au lieu d'une par
  article.
- **Échap revient d'un cran**, comme dans le jeu : elle ferme l'article de La Transversale ou du blog, la conférence
  de presse, le post ou le profil de Kop (et ses menus), Influence et le dossier de MailBox, le match déplié de
  Scoreline. Jamais en pleine saisie ni dans une fenêtre ouverte.
- **Erreurs de synchro guidées** : le message dit quoi faire et propose le bon bouton (« Ma sauvegarde », « Réglages
  de l'IA », « Réessayer ») : sauvegarde introuvable ou illisible, clé ou modèle d'IA refusés, quota gratuit du jour
  épuisé (plus de nouvel essai automatique toutes les 3 minutes, inutile jusqu'au lendemain), sauvegarde en cours
  d'écriture par le jeu, erreur passagère. Une sauvegarde déplacée ou supprimée donne « Sauvegarde introuvable » au
  lieu de l'erreur brute de Windows.
- **Synchronisation allégée** : La Transversale et l'édition (blog, Kop, mails) s'écrivent en même temps (l'édition
  connaît le plan des articles du jour, auteurs et sujets, sans attendre leur texte) ; les discussions sur Kop passent
  au modèle léger du fournisseur (gemini-3.5-flash-lite, Claude Haiku, GPT mini…), la vérification des faits reste au
  modèle choisi. Une édition demande 3 requêtes au modèle choisi au lieu de 4 ou 5 (plus une s'il faut reprendre des
  articles), et dure environ deux fois moins longtemps. Quand le quota du jour d'un modèle est épuisé, le suivant
  répond directement pendant une heure, sans le redemander à chaque étape.
- Le journal de la synchronisation donne la durée de chaque étape (lecture de la sauvegarde, La Transversale et ses
  reprises, édition, vérification des faits, discussions sur Kop, enregistrement) et le modèle d'IA qui a répondu
  (celui de secours quand le premier est saturé), aussi notés dans `activity.log`.

## 0.9.0 — 2026-10-21 · première bêta

Première version distribuée, à des testeurs.

### Nouveautés
- **Six langues** : français, English, español, italiano, português (Brasil), Deutsch. Un seul réglage « Langue »,
  en tête des Réglages, pour l'interface et pour tout ce que l'IA écrit. Les posts écrits sans IA (comptes officiels
  des clubs et des compétitions, ralentis, réponses types des joueurs), les promesses, le brief du matin, les
  fenêtres de Windows, les notifications et les messages d'erreur suivent aussi la langue. Ce qui est déjà publié
  reste dans sa langue d'origine.
- **Interface LifeLegend** (charte « Or et nuit », polices Mona Sans et Newsreader, icônes Heroicons) : La
  Transversale, le blog des supporters, Kop, MailBox, Scoreline, Réglages.
- **Scoreline** : la saison du joueur sur tous ses clubs après un transfert (statistiques, graphiques avec le repère
  du transfert, matchs avec l'ancien club).
- **MailBox** : les fils d'avant un transfert gardent l'identité de l'ancien club ; l'agent écrit moins souvent,
  seulement quand il a du nouveau ; objets de mails plus variés.
- Section « À propos » dans les Réglages (version, avertissement, licences).
- Nouvelle icône : le logo LifeLegend sur deux lignes, LIFE au-dessus de LEGEND, lisible jusqu’en petit (fenêtre,
  raccourci, `LifeLegend.exe`), générée par `npm run icons`.

### Changements
- La **réorientation d'offres** (l'agent fait passer une vraie offre au nom d'un autre club en modifiant la
  sauvegarde) devient **facultative et désactivée par défaut**, signalée comme expérimentale
  (Réglages › Ta sauvegarde). Sans elle, LifeLegend ne fait que lire la sauvegarde.
- Avertissement sur les vraies personnes : à l'accueil, dans « À propos », en pied de page de La Transversale et de
  Kop, et dans les notices.
- Kop : « Se désabonner » devient « Ne plus suivre » (« Se désabonner » reste pour la newsletter).

### Licences
- LifeLegend est publié sous licence MIT (`LICENSE`).
- `THIRD-PARTY-NOTICES.txt` liste les polices (OFL), icônes et mises en page reprises (MIT), données Wikidata (CC0),
  Electron et les dépendances, avec leurs licences.

### Distribution
- Dossier portable pour Windows (`npm run dist`) : `LifeLegend.exe`, sans installation, avec un mode d'emploi en
  français (`LISEZMOI.txt`) et en anglais (`README.txt`), et une fiche pour les bêta-testeurs (`BETA.txt`).
- Tests dans le projet (`npm test`, voir `tests/README.md`).

### Limites connues
- Testé surtout sur PES 2021 de base avec Google AI Studio (Gemini) ; Football Life et les autres fournisseurs d'IA
  sont moins éprouvés.
- `LifeLegend.exe` n'est pas signé (avertissement de Windows au premier lancement).
- Les journalistes et le journal national gardent leurs noms français dans toutes les langues.

## Avant la 0.9.0

Développement sous les noms LiveTweet puis LegendLife (interface archivée), versions 0.1.x non distribuées.
