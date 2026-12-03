// The sayings shown while the night passes in bed (game/night.js): genuine lines of the ancient Greeks on courage, effort
// and endurance, each as its source has it (checked against the Perseus texts, Diels–Kranz and the editions named; the
// Delphic maxims as Plato quotes them, Protagoras 343b), with an English rendering and where it comes from. They are shown
// in capitals without accents, as they were carved (night.js carved), so only the letters matter on screen; the accents
// are kept here as the texts print them. A new one goes anywhere: each night shows the one its day counts to (night.js).
export const SAYINGS = [
  { gr: 'Χαλεπὰ τὰ καλά.', en: 'Fine things are hard.', by: 'A proverb, in Plato, Republic 435c' },
  { gr: 'τέτλαθι δή, κραδίη· καὶ κύντερον ἄλλο ποτ᾽ ἔτλης.', en: 'Endure, my heart: you have endured worse than this.', by: 'Homer, Odyssey 20.18' },
  { gr: 'τῆς δ᾽ ἀρετῆς ἱδρῶτα θεοὶ προπάροιθεν ἔθηκαν ἀθάνατοι.', en: 'Before excellence the immortal gods have set sweat.', by: 'Hesiod, Works and Days 289–290' },
  { gr: 'Μελέτη τὸ πᾶν.', en: 'Practice is everything.', by: 'Periander, in Diogenes Laertius 1.99' },
  { gr: 'τλητὸν γὰρ Μοῖραι θυμὸν θέσαν ἀνθρώποισιν.', en: 'The Fates have given men an enduring heart.', by: 'Homer, Iliad 24.49' },
  { gr: 'Γνῶθι σαυτόν.', en: 'Know yourself.', by: 'Inscribed at Apollo\'s temple at Delphi' },
  { gr: 'ἐὰν μὴ ἔλπηται, ἀνέλπιστον οὐκ ἐξευρήσει.', en: 'Who does not hope will not find the unhoped-for.', by: 'Heraclitus, fragment 18' },
  { gr: 'ἔργον δ᾽ οὐδὲν ὄνειδος, ἀεργίη δέ τ᾽ ὄνειδος.', en: 'Work is no disgrace; idleness is the disgrace.', by: 'Hesiod, Works and Days 311' },
  { gr: 'αἰὲν ἀριστεύειν καὶ ὑπείροχον ἔμμεναι ἄλλων.', en: 'Always to be the best, and to stand above the rest.', by: 'Homer, Iliad 6.208' },
  { gr: 'μεγάλα γὰρ πρήγματα μεγάλοισι κινδύνοισι ἐθέλει καταιρέεσθαι.', en: 'Great things are won through great dangers.', by: 'Herodotus 7.50' },
  { gr: 'μία γὰρ χελιδὼν ἔαρ οὐ ποιεῖ.', en: 'One swallow does not make a spring.', by: 'Aristotle, Nicomachean Ethics 1098a18' },
  { gr: 'Μηδὲν ἄγαν.', en: 'Nothing in excess.', by: 'Inscribed at Apollo\'s temple at Delphi' },
  { gr: 'εἷς οἰωνὸς ἄριστος ἀμύνεσθαι περὶ πάτρης.', en: 'One omen is best: to fight for your homeland.', by: 'Homer, Iliad 12.243' },
  { gr: 'πάθει μάθος.', en: 'Through suffering, learning.', by: 'Aeschylus, Agamemnon 177' },
  { gr: 'τὸ εὔδαιμον τὸ ἐλεύθερον, τὸ δ᾽ ἐλεύθερον τὸ εὔψυχον.', en: 'Happiness is freedom, and freedom is courage.', by: 'Pericles, in Thucydides 2.43.4' },
  { gr: 'εἰ γάρ κεν καὶ σμικρὸν ἐπὶ σμικρῷ καταθεῖο καὶ θαμὰ τοῦτ᾽ ἔρδοις, τάχα κεν μέγα καὶ τὸ γένοιτο.', en: 'Add a little to a little, and do it often, and soon it will be great.', by: 'Hesiod, Works and Days 361–362' },
  { gr: 'Καιρὸν γνῶθι.', en: 'Know your moment.', by: 'Pittacus, in Diogenes Laertius 1.79' },
  { gr: 'ἦθος ἀνθρώπῳ δαίμων.', en: 'Character is a man\'s fate.', by: 'Heraclitus, fragment 119' },
  { gr: 'ἃ γὰρ δεῖ μαθόντας ποιεῖν, ταῦτα ποιοῦντες μανθάνομεν.', en: 'What we must learn to do, we learn by doing.', by: 'Aristotle, Nicomachean Ethics 1103a32–33' },
  { gr: 'τέκνον, ἢ τὰν ἢ ἐπὶ τᾶς.', en: 'Child: with it, or on it.', by: 'A Spartan mother, giving her son his shield, in Plutarch, Moralia 241f' },
  { gr: 'γένοι᾽ οἷος ἐσσὶ μαθών.', en: 'Become who you are, having learned what that is.', by: 'Pindar, Pythian 2.72' },
  { gr: 'ἀνέχου καὶ ἀπέχου.', en: 'Bear and forbear.', by: 'Epictetus, in Aulus Gellius 17.19.6' },
  { gr: 'ὁ βίος βραχύς, ἡ δὲ τέχνη μακρή.', en: 'Life is short, the craft long.', by: 'Hippocrates, Aphorisms 1.1' },
  { gr: 'Μολὼν λαβέ.', en: 'Come and take them.', by: 'Leonidas at Thermopylae, in Plutarch, Moralia 225c–d' },
  { gr: 'γηράσκω δ᾽ αἰεὶ πολλὰ διδασκόμενος.', en: 'I grow old ever learning many things.', by: 'Solon, fragment 18' },
];
