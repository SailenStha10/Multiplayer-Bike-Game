# Every spoken line: writes src/audio/lines.json and public/voice/*.m4a with open Nepali voices.
#   pip install piper-tts, put the two voices in data/raw/voice, then: python scripts/voice-lines.py
import json, os, subprocess, tempfile, wave
from piper import PiperVoice, SynthesisConfig

K, Y, P = 'साहुजी · Shopkeeper', 'तपाईं · You', 'बटुवा · Passer-by'
lines = {}
def add(key, who, female, np, roman):
    lines[key] = {'who': who, 'female': female, 'np': np, 'roman': roman}

add('hello_bhai', K, False, 'के छ भाइ?', 'K xa bhai?')
add('hello_bahini', K, False, 'के छ बहिनी?', 'K xa bahini?')
add('petrol_bhai', K, False, 'नमस्ते भाइ, कति लिटर हाल्ने?', 'Namaste bhai, kati litre halne?')
add('petrol_bahini', K, False, 'नमस्ते बहिनी, कति लिटर हाल्ने?', 'Namaste bahini, kati litre halne?')
add('call_chiya', K, False, 'तातो चिया छ, बस्नुस् न!', 'Tato chiya xa, basnus na!')
add('call_momo', K, False, 'आउनुस्, आउनुस्! दाइ, तातो मोमो छ!', 'Aaunus, aaunus! Dai, tato momo xa!')
add('call_thakali', K, False, 'खाना तयार छ, थकाली सेट पनि छ!', 'Khana tayar xa, Thakali set pani xa!')
add('menu', K, False, 'मोमो, चाउमिन, थकाली खाना, सबै छ!', 'Momo, chowmein, Thakali khana, sabai xa!')
add('menu_stall', K, False, 'तातो चिया, लस्सी, सेल रोटी छ!', 'Tato chiya, lassi, sel roti xa!')
add('coming', K, False, 'छ नि! बस्नुस्, अहिले ल्याइदिन्छु।', 'Xa ni! Basnus, ahile lyaidinchu.')
add('liked', K, False, 'कस्तो लाग्यो?', 'Kasto lagyo?')
add('filled', K, False, 'भयो, राम्रोसँग जानुहोस् है!', 'Bhayo, ramrosanga januhos hai!')
for sex, female, elder, elder_r in (('m', False, 'दाइ', 'Dai'), ('f', True, 'दिदी', 'Didi')):
    add(f'ask_{sex}', Y, female, 'दाइ, के के पाइन्छ?', 'Dai, ke ke paaincha?')
    add(f'askpetrol_{sex}', Y, female, 'दाइ, पेट्रोल हालिदिनुस् न।', 'Dai, petrol halidinus na.')
    add(f'thanks_{sex}', Y, female, 'एकदम मीठो थियो, धन्यवाद!', 'Ekdam mitho thiyo, dhanyabad!')
    for dish, np, roman in (('thakali', 'थकाली खाना', 'Thakali khana'), ('momo', 'मोमो', 'momo'), ('chowmein', 'चाउमिन', 'chowmein'),
                            ('selroti', 'सेल रोटी', 'sel roti'), ('lassi', 'लस्सी', 'lassi'), ('chiya', 'चिया', 'chiya')):
        add(f'order_{dish}_{sex}', Y, female, f'दाइ, {np} छ? एउटा दिनुस् न।', f'Dai, {roman} xa? Euta dinus na.')

# Small talk with people on the street: what you say, then their answer.
TALK = (
    (('नमस्ते! सन्चै हुनुहुन्छ?', 'Namaste! Sanchai hunuhuncha?'), ('सन्चै छु, तपाईं नि?', 'Sanchai xu, tapai ni?')),
    (('आज मौसम कस्तो लाग्यो?', 'Aaja mausam kasto lagyo?'), ('एकदम रमाइलो छ, घुम्न ठीक दिन।', 'Ekdam ramailo xa, ghumna thik din.')),
    (('अगाडिको बाटो कस्तो छ?', 'Agadiko bato kasto xa?'), ('घुम्ती धेरै छन्, बिस्तारै जानू।', 'Ghumti dherai xan, bistarai janu.')),
    (('यहाँ मीठो खाना कहाँ पाइन्छ?', 'Yaha mitho khana kaha paaincha?'), ('ऊ त्यो खाजा घरमा जानुस्।', 'U tyo khaja gharma janus.')),
    (('तपाईं यहीँकै हो?', 'Tapai yahikai ho?'), ('हो, सानैदेखि यहीँ बस्छु।', 'Ho, sanaidekhi yahi baschu.')),
    (('हामी घुम्न आएका हौँ।', 'Hami ghumna aayeka haun.'), ('राम्रो गर्नुभयो, नेपाल घुम्नै पर्छ!', 'Ramro garnubhayo, Nepal ghumnai parcha!')),
)
for sex, female in (('m', False), ('f', True)):
    for i, (mine, theirs) in enumerate(TALK):
        add(f'talk{i}_you_{sex}', Y, female, *mine)
        add(f'talk{i}_them_{sex}', P, female, *theirs)

voices = {False: (PiperVoice.load('data/raw/voice/chitwan.onnx'), None), True: (PiperVoice.load('data/raw/voice/google.onnx'), 8)}
os.makedirs('public/voice', exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    for key, line in lines.items():
        voice, speaker = voices[line['female']]
        path = os.path.join(tmp, f'{key}.wav')
        with wave.open(path, 'wb') as out:
            voice.synthesize_wav(line['np'], out, syn_config=SynthesisConfig(speaker_id=speaker))
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', path, f'public/voice/{key}.m4a'], check=True)
json.dump(lines, open('src/audio/lines.json', 'w'), ensure_ascii=False, indent=1)
print(len(lines), 'lines')
