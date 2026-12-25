# Skat

Score the most points on the list: win the games you play alone against the other two, and beat them when they play. For three players, or four with the dealer sitting out each hand.

## In short

- Bid for the right to play alone (the declarer). The others play together against you.
- Take the skat and put two cards away, or play Hand without it. Then announce a suit, Grand or Null.
- Push a card up and off your phone onto the board. Follow suit if you can.
- Win with 61 of the 120 card points (Null: take no trick), and don't bid more than your game is worth.

![Three players, a trick in the middle and the bidding](assets/how-to-play.svg)

## The cards

32 cards: 7, 8, 9, 10, Jack, Queen, King, Ace in clubs, spades, hearts and diamonds. Everyone gets ten; two lie face down as the **skat**.

| Card | Ace | 10 | King | Queen | Jack | 9, 8, 7 |
|---|---|---|---|---|---|---|
| Points | 11 | 10 | 4 | 3 | 2 | 0 |

In a **Suit game** the four jacks are the highest trumps (clubs, spades, hearts, diamonds jack), then the trump suit: A, 10, K, Q, 9, 8, 7. In a **Grand** only the jacks are trumps. Other suits rank A, 10, K, Q, 9, 8, 7. In **Null** there are no trumps and the order is A, K, Q, J, 10, 9, 8, 7.

## Bidding

The player after the dealer is **forehand**, then **middlehand**, then **rearhand**. Middlehand bids to forehand: 18, 20, 22, 23, 24, 27, 30 … Forehand answers **Yes** (holds) or **Pass**. Then rearhand bids to whoever is left. The last one in plays at the highest value. If nobody bids at all, forehand may play at 18; otherwise the hand is **passed in** and the next one is dealt (no Ramsch).

On your phone: **Bid** (− and + choose a higher value), **Yes** or **Pass**.

## Announcing

- **Take the skat**, tap two cards to put away (their points count for you), then announce. Or **Play Hand**: the skat stays, and the game is worth more.
- Suit: clubs 12, spades 11, hearts 10, diamonds 9. Grand 24. Null 23, Null Hand 35, Null Ouvert 46, Null Ouvert Hand 59.
- In a Hand game you may announce **Schneider** (you'll take 90 points) or **Schwarz** (every trick). **Ouvert**: your cards lie open on the board; a Suit or Grand Ouvert is a Hand game with Schwarz announced.

## The game's value

A Suit or Grand game is its base value times its **level**: 1, plus the **matadors** (with or without the top trumps in a row: with clubs jack, count how many top trumps you hold; without it, how many are missing), plus one each for Hand, Schneider, Schneider announced, Schwarz, Schwarz announced and Ouvert. Your cards and the skat count for the matadors.

If the value is less than your bid you have **overbid**: the game is lost, at the smallest multiple of its base value that reaches the bid.

## Playing

Forehand leads. Follow the suit led if you can (in Suit and Grand the jacks belong to the trumps); otherwise play any card. The highest trump wins, else the highest card of the suit led. The winner leads the next trick. On your phone the cards you may play lift; push one off the top, or let go of it above the line under the status.

## Scoring: the Seeger-Fabian list

- Won: the declarer scores the game's value **+ 50**.
- Lost: the declarer loses **2 × the value + 50**, and every other player at the table gets **40** (with four players **30**).

The list shows every hand; after the last one the highest total wins. Tournament lists run 36 hands with three players and 48 with four. There is no Kontra or Re yet.

## Settings

| Setting | Default | What it does |
|---|---|---|
| Hands to play | 3 | How many hands the list has: 1 (to try things out), 3 (a short game), 6, 12, 18, 24 or 36. With four players it becomes a multiple of 4, so everyone deals equally often: 3 is 4, 6 is 8 and 18 is 20. |
| Seconds per turn (0 = no limit) | 0 | When time runs out, the table moves for you as an AI player would. |
| Seconds before the next hand (0 = until Next hand) | 30 | How long the board shows a hand's result. **Pause** on the board stops the countdown and **Resume** goes on from the time left; **Next hand** deals at once. After the last hand its result shows the same way, and **Final result after N hands** (or the countdown) leads to the final list. |
| Seed for the deals (the same seed deals the same cards) | new each game | Type in a seed from a list's end to play the same deals again. The board shows it in its settings and under the final list. |
| Show the card points | off | A learning aid: the board's panel counts the declarer's and the defenders' card points as tricks are taken. |
| Bid hint on the phone | off | A learning aid: a **Hint** button on your phone suggests a bid for your cards and explains it. |

On the board's settings: **Card design** (Berlin pattern, with Bube, Dame and König marked B, D, K; English pattern, J, Q, K; or Classic, ivory cards with painted figures, J, Q, K), **Suit colours** (classic, or the tournament's four colours: spades green, diamonds orange) and **Card back** (classic, or Skylar Technology). They change only the look. The board can face any of its four edges with the arrows in its corners: the cards keep facing their players, and the words on the board turn to the edge it faces.

## Learning aids

Two settings help while you learn; both are off by default, as tournament rules have it.

- **Show the card points**: the board's panel shows *Declarer* and *Defenders* points as the tricks are taken. The two cards put away are counted for the declarer only once the hand is over (as the list counts them), so the running count never tells the defenders what was put away. At the end the two add up to 120. Not in Null.
- **Bid hint on the phone**: while you bid (and when you decide between Hand and the skat) your phone shows **Hint** at the top. It opens below your cards (the page scrolls; your cards stay as large as before) with a suggested bid and how it comes together: the game, your trumps, the matadors (with or without), the value (for example Hearts 10 × 3 = 30), your hand's strength against what the game needs, and why the other games are out. **Strong AI's view** plays your hand out on 16 possible deals, as the strong AI does, and shows each game's win chance, its expected list score at the bid and how far the strong AI would bid. It takes a few seconds. The hint uses only your own cards and position; nobody else sees it and nothing about it is sent to the table.

## AI players

Each AI player has a **Play style**, shown and changed in the board's settings beside its name:

- **Strong** (the default): before each decision it plays the hand out on many possible deals of the cards it cannot see, with every card open, and picks what works best (Monte Carlo with a double-dummy solver). It knows only what you would know in its seat: its cards, the cards played, who could not follow suit and what was bid.
- **Expert**: the strong player thinking longer. It plays out about three times as many deals, searches each one further, and tries more games and more ways to put away the skat. It knows no more than the strong player, but plays it better; a move can take a few seconds (its seat plate shows "Thinking").
- **Basic**: quick rules of thumb; easier to beat.

## Four players, awards and changing players

With four, the dealer sits each hand out and still scores 30 when the declarer loses. At the end, **Awards and Results** shows awards such as *Soloist*, *Grand Master*, *Zero Hero* and *The Wall*. If someone has to go, the board can exchange them for another person or an AI player; the newcomer plays on with the same cards and points.
