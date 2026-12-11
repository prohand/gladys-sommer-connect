# Sommer Connect

Pilotez depuis Gladys vos portes de garage, portails et barrières **SOMMER** reliés à un boîtier **SOMweb**, comme avec l'application SOMMER : ouvrir, fermer, voir si la porte est ouverte, et réagir dans vos scènes.

## Prérequis

- Un boîtier SOMMER SOMweb, déjà configuré avec vos portes dans l'application SOMMER.
- Un utilisateur SOMweb pour Gladys (créez-en un dédié dans SOMweb : vous pourrez le révoquer sans toucher aux autres).
- Pour l'accès cloud : l'**accès à distance** activé dans SOMweb, et l'**UDI** du boîtier (sur son étiquette, ou dans **Information** sur l'interface SOMweb).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Sommer Connect** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Dans l'onglet **Configuration** de l'intégration :

- **UDI SOMweb** : pour passer par le cloud SOMweb (`https://<UDI>.somweb.world`).
- **Adresse locale** (facultative) : l'adresse IP du boîtier sur votre réseau, par exemple `192.168.1.20`. Fixez-la dans votre box internet.
- **Nom d'utilisateur** et **mot de passe** SOMweb.
- **Intervalle de rafraîchissement** : fréquence de lecture de l'état des portes (30 s par défaut). Après une commande, l'état est relu toutes les 5 s pendant 90 s.
- **Préférer la connexion locale** : avec l'UDI et l'adresse locale, l'intégration passe d'abord par le réseau local et bascule sur le cloud s'il ne répond pas (ou l'inverse si l'option est désactivée). Le badge de chaque appareil indique le chemin utilisé, avec un point orange en cas de bascule.

Remplissez au moins l'UDI **ou** l'adresse locale. Cliquez sur **Tester la connexion** : le message indique le chemin utilisé et les portes trouvées.

## Utilisation

Ouvrez l'onglet **Découverte** : chaque porte du boîtier y apparaît, avec deux fonctionnalités :

- **Porte** : les boutons ouvrir et fermer. SOMweb ne sait pas arrêter une porte en mouvement, le bouton stop est refusé.
- **Fermée** : un capteur d'ouverture (fermé / ouvert), gardé en historique et utilisable dans les conditions de scène.

SOMweb indique l'état final de la porte : pendant la manœuvre, elle reste affichée dans son état précédent (une porte en train de se fermer reste « ouverte » jusqu'à la fin).

## Scènes et tableaux de bord

**Déclencheurs**

- **Porte SOMMER ouverte ou fermée** : une porte a fini de s'ouvrir ou de se fermer, depuis Gladys, une télécommande ou l'application SOMMER. Filtrez par porte et par nouvel état ; variables : `door_name`, `state` (`open` ou `closed`).
- **Connexion SOMweb perdue ou rétablie** : le boîtier ne répond plus, ou de nouveau. Filtrez par événement ; variables : `status` (`lost` ou `restored`), `message`.

**Actions**

- **Ouvrir ou fermer une porte SOMMER** : ouvrir, fermer ou démarrer (inverser). Ouvrir et fermer ne font rien si la porte y est déjà. Sorties : `command_sent`, `previous_state`.
- **Lire l'état d'une porte SOMMER** : demande l'état actuel à SOMweb. Sorties : `state`, `is_open`.

**Widget « Portes SOMMER »** : le nombre de portes ouvertes, l'état de chaque porte et le chemin de connexion. Choisissez une porte dans ses réglages (ou n'ayez qu'une porte) pour afficher les boutons **Ouvrir** (avec confirmation) et **Fermer**. Le bouton **Rafraîchir** relit les portes.

## Sécurité

Le mot de passe SOMweb reste dans la configuration de Gladys et n'est jamais écrit dans les logs. Ouvrir une porte de garage à distance ouvre votre maison : protégez l'accès à Gladys et vérifiez vos scènes.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-sommer-connect/issues).
