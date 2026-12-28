# Voix du guide

112 fichiers dans `src/renderer/src/guide/voix`, un par composant, nommés comme les étiquettes des écrans : `tickets.print.ogg` pour `data-guide="tickets.print"`. Voix : ElevenLabs, « Guillaume - Narrator ».

## Changer une phrase

1. Modifiez le texte dans `src/shared/i18n/fr-guide.ts`. À l'écran, les chiffres et les sigles s'écrivent normalement (« 18 tickets », « PDF »).
2. Générez la phrase dans ElevenLabs avec la même voix et les mêmes réglages. Pour la voix, écrivez comme on parle : « dix-huit tickets », « P D F ».
3. Convertissez le MP3 au même format et au même volume que les autres :

```powershell
ffmpeg -y -i phrase.mp3 -map_metadata -1 -af "volume=4dB,alimiter=limit=0.89:level=false,afade=t=in:d=0.02,adelay=80" -ac 1 -ar 48000 -c:a libopus -b:a 40k -application voip src/renderer/src/guide/voix/tickets.print.ogg
```

4. Écoutez-la dans Tapakila (`npm run dev`, puis le « ? »).

## Ajouter un composant

Ajoutez son texte dans `fr-guide.ts`, son étape dans `src/renderer/src/guide/steps.ts`, son étiquette `data-guide` dans l'écran, et sa voix. `npm test` signale ce qui manque.

## D'où viennent les voix

`texte-elevenlabs.md` contient les trois textes collés dans ElevenLabs. Les trois MP3 ont été coupés aux pauses, puis chaque extrait a été vérifié avec la reconnaissance vocale de Windows. « sur le casque » a été coupé de `window.guide.ogg` quand le bouton est devenu un « ? ».

La licence dépend de l'offre ElevenLabs avec laquelle les voix sont générées : l'offre gratuite interdit l'usage commercial et demande de citer elevenlabs.io.
