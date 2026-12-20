# localize_gamemap.py：把老師提供的 Game Map（英文「世界動物」）改成繁體中文的「世界動物探險地圖」
# 用法：python -X utf8 tools/localize_gamemap.py
# 只改 h5p/main/content/content.json 的文字；地圖、圖片、關卡位置與函數庫都不動。
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / 'h5p/main/content/content.json'
d = json.loads(PATH.read_text(encoding='utf-8'))

# ---------- 共用按鈕／介面文字（各題型的英文 UI 字串，一律換成中文） ----------
UI = {
    'Check': '檢查', 'Submit': '送出', 'Show solution': '看答案', 'Show solutions': '看答案', 'Retry': '再試一次',
    'Show tip': '看提示', 'Tip available': '有提示', 'Feedback available': '有回饋', 'Read feedback': '閱讀回饋',
    'Wrong answer': '答錯', 'Correct answer': '答對', 'Should have been checked': '應該要選',
    'Should not have been checked': '不應該選', 'Please answer before viewing the solution': '請先作答再看答案',
    'You got :num out of :total points': '得分 :num / :total', 'Correct!': '答對了！', 'Incorrect!': '答錯了！',
    'Correct answer:': '正確答案：', 'Feedback': '回饋', 'Reset drop': '清除', 'Cancel': '取消', 'Finish': '完成',
    'Confirm': '確定', 'Finish ?': '完成？', 'Retry ?': '再試一次？', 'Are you sure you wish to finish ?': '確定要完成嗎？',
    'Are you sure you wish to retry ?': '確定要重新作答嗎？', 'Next question': '下一題', 'Solution list': '答案列表',
    'Should have been selected': '應該要選', 'Should not have been selected': '不應該選', 'Close': '關閉',
    'Mute feedback sound': '關閉音效', 'Slide :num of :total': '第 :num 題，共 :total 題', 'Question :num': '第 :num 題',
    'Please fill in all blanks to view solution': '請先填完所有空格再看答案', 'Answered correctly': '答對',
    'Answered incorrectly': '答錯', 'Tip': '提示', 'Card turns': '翻牌次數', 'Time spent': '花費時間',
    'Good work!': '做得好！', 'Reset': '重新開始', 'All of the cards have been found.': '所有卡片都配對成功了！',
    'Turn': '翻面', 'Next': '下一張', 'Previous': '上一張', 'I got it right!': '我答對了！', 'I got it wrong': '我答錯了',
    'Round @round': '第 @round 回合', 'Cards left: @number': '剩下 @number 張', 'Proceed to round @round': '進入第 @round 回合',
    'Start over': '重新開始', 'Summary': '總結', 'Cards you got right:': '答對的卡片：', 'Cards you got wrong:': '答錯的卡片：',
    'Overall Score': '總分', 'Card @card of @total': '第 @card 張，共 @total 張', 'Card front': '正面', 'Card back': '背面',
}


def localize_ui(obj):
    """遞迴把 params 裡和 UI 表完全相同的英文字串換成中文（題目內容另外處理）。"""
    if isinstance(obj, dict):
        return {k: localize_ui(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [localize_ui(v) for v in obj]
    if isinstance(obj, str) and obj in UI:
        return UI[obj]
    return obj


def mc_answers(items):
    return [{'correct': ok, 'tipsAndFeedback': {'tip': '', 'chosenFeedback': '', 'notChosenFeedback': ''},
             'text': f'<div>{t}</div>\n'} for t, ok in items]


# ---------- 每一關的中文標題與題目 ----------
LABELS = ['第1站：格陵蘭的動物', '第2站：北極熊小測驗', '第8站：動物翻牌記憶', '第3站：北美洲拖曳填字',
          '第4站：南美洲填空題', '第5站：非洲動物字卡', '第6站：歐亞動物判斷', '第7站：澳洲動物問答']

els = d['gamemapSteps']['gamemap']['elements']
P = [e['contentsList'][0]['contentType']['params'] for e in els]

P[0]['text'] = (
    '<p>格陵蘭雖然又冰又冷，還是住著許多適應寒冷的動物。一起來認識牠們：</p><ol>'
    '<li><p><strong>北極熊：</strong>陸地上最大的肉食動物，很會游泳，主要在海冰上捕食海豹。</p></li>'
    '<li><p><strong>北極狐：</strong>毛很厚，毛色會隨季節改變，冬天是白色，可以躲在雪地裡。</p></li>'
    '<li><p><strong>馴鹿：</strong>有寬大的蹄，方便在雪地上行走。</p></li>'
    '<li><p><strong>北極兔：</strong>冬天換成白毛，夏天換成褐色的毛來保護自己。</p></li>'
    '<li><p><strong>海豹：</strong>很會在冰冷的海水裡游泳，常在浮冰上休息和生寶寶。</p></li>'
    '<li><p><strong>鯨魚：</strong>座頭鯨等鯨魚會游到格陵蘭附近的海域覓食。</p></li>'
    '<li><p><strong>海鳥：</strong>絨鴨、管鼻鸌會在懸崖和岩石海岸築巢。</p></li></ol>'
    '<p>讀完後，往下一站挑戰小測驗吧！</p>')

P[1]['question'] = '<p>北極熊主要吃什麼？</p>\n'
P[1]['answers'] = mc_answers([('海豹和其他海洋哺乳動物', True), ('青草和植物', False),
                              ('小魚和蝦蟹', False), ('昆蟲和小老鼠', False)])

P[3]['taskDescription'] = '<p>把下面的詞語拖到正確的空格：白頭海鵰與浣熊</p>\n'
P[3]['textField'] = (
    '北美洲有森林、沙漠和海洋，住著各式各樣的動物。最有名的是*白頭*海鵰，'
    '牠是一種大型猛禽，有*白色*的頭和*黃色*的鳥喙，常在河流和湖泊附近捕*魚*，'
    '是美國自由與力量的象徵。\n\n'
    '另一種有趣的動物是浣熊。浣熊很聰明，臉上有像*面罩*一樣的花紋，住在森林和城市裡，'
    '常常在垃圾桶*翻找*食物。牠們的前掌非常*靈巧*，可以抓取和操作東西。')

P[4]['text'] = '請填入缺少的詞語'
P[4]['behaviour']['caseSensitive'] = False
P[4]['questions'] = [
    '<p>南美洲有雨林、草原和高山，住著許多特別的動物。巨嘴鳥有色彩鮮豔的*羽毛*和又大又亮的*鳥喙*，'
    '住在雨林裡，喜歡吃*水果*。</p>\n'
    '<p>水豚是世界上最大的*囓齒*動物，長得像巨大的天竺鼠，很會游泳，常成群住在水邊吃草。</p>\n']

P[5]['description'] = '<p>認識非洲動物：看圖猜猜看，再翻面看答案</p>\n'
for card, (name, ans) in zip(P[5]['dialogs'], [
        ('斑馬', '斑馬身上有黑白相間的條紋，喜歡成群生活在草原上。'),
        ('長頸鹿', '長頸鹿是陸地上最高的動物，有長長的脖子和特別的斑點花紋。'),
        ('獅子', '獅子是大型貓科動物，公獅有漂亮的鬃毛，被稱為「萬獸之王」。'),
        ('大象', '大象有長鼻子和大耳朵，很聰明，家族感情很好。')]):
    card['text'] = f'<p style="text-align:center">{name}</p>\n'
    card['answer'] = f'<p style="text-align:center">{ans}</p>\n'

# SingleChoiceSet：每題第一個選項是正確答案
P[6]['choices'][0]['question'] = '哪一句話是正確的？'
P[6]['choices'][0]['answers'] = ['山貓是耳朵尖尖的野生貓科動物，住在歐亞大陸。', '無尾熊常出現在歐亞大陸的森林裡。',
                                 '大象住在歐亞大陸寒冷的北方森林。', '企鵝是歐亞大陸草原上常見的鳥。']
P[6]['choices'][1]['question'] = '哪一句話是正確的？'
P[6]['choices'][1]['answers'] = ['狼很聰明，會成群在歐亞大陸的森林和平原生活。', '長頸鹿原本就住在歐亞大陸的草原上。',
                                 '袋鼠是歐亞大陸最常見的動物。', '企鵝常常到歐亞大陸的森林散步。']
P[7]['choices'][0]['question'] = '哪一種澳洲動物會把寶寶放在育兒袋裡？'
P[7]['choices'][0]['answers'] = ['袋鼠', '鴯鶓', '笑翠鳥', '鴨嘴獸']
P[7]['choices'][1]['question'] = '哪一種澳洲動物會生蛋，而且有像鴨子一樣的嘴？'
P[7]['choices'][1]['answers'] = ['鴨嘴獸', '袋鼠', '無尾熊', '笑翠鳥']

P[2]['l10n'].update({'label': '記憶翻牌：找出相同的動物卡片。', 'cardPrefix': '卡片 %num：', 'cardUnturned': '未翻開。',
                     'cardMatched': '配對成功。', 'cardTurned': '已翻開。', 'cardMatchedA11y': '配對成功！',
                     'cardNotMatchedA11y': '沒有配對成功，請再翻其他卡片。'})

for e, label, p in zip(els, LABELS, P):
    e['label'] = label
    e['contentsList'][0]['contentType']['params'] = localize_ui(p)

# ---------- Game Map 本身的文字 ----------
d['headline'] = '世界動物探險地圖'
d['showTitleScreen'] = True
d['titleScreen']['titleScreenIntroduction'] = '<p style="text-align:center">跟著地圖走遍世界，認識各大洲的動物！<br>每完成一站，就能打開下一站。</p>'
d['endScreen']['noSuccess']['endScreenTextNoSuccess'] = '<p style="text-align:center">還有幾站沒有拿到滿分，再挑戰一次吧！</p>'
d['endScreen']['success']['endScreenTextSuccess'] = '<p style="text-align:center">恭喜你走完整張世界動物地圖！</p>'
d['endScreen']['overallFeedback'] = [{'from': 0, 'to': 59, 'feedback': '再接再厲！'},
                                     {'from': 60, 'to': 99, 'feedback': '很棒，快要全部答對了！'},
                                     {'from': 100, 'to': 100, 'feedback': '太厲害了，全部答對！'}]
d['l10n'].update({
    'start': '開始', 'continue': '繼續', 'restart': '重新開始', 'showSolutions': '看答案',
    'completedMap': '你完成整張地圖了！', 'fullScoreButnoLivesLeft': '你拿到滿分，但生命用完了！',
    'confirmFinishHeader': '結束地圖？', 'confirmFinishDialog': '現在結束的話，就不能再探索地圖了。',
    'confirmFinishDialogSubmission': '你的分數會送出。', 'confirmFinishDialogQuestion': '確定要結束嗎？',
    'confirmAccessDeniedHeader': '這一站還沒打開', 'confirmAccessDeniedDialog': '要先完成前面的關卡，才能打開這一站。',
    'yes': '是', 'no': '否', 'confirmGameOverHeader': '遊戲結束！', 'confirmGameOverDialog': '生命用完了，請再試一次！',
    'confirmTimeoutHeader': '時間到！', 'confirmTimeoutDialog': '時間用完了。', 'confirmTimeoutDialogLostLife': '時間用完，失去一條命。',
    'confirmScoreIncompleteHeader': '還沒拿到滿分！', 'confirmIncompleteScoreDialogLostLife': '沒有拿到滿分，失去一條命。',
    'confirmFullScoreHeader': '你拿到滿分了！', 'confirmFullScoreDialog': '你已經拿到滿分，也可以繼續探索其他站。',
    'confirmFullScoreDialogLoseLivesAmendmend': '小心！還是有可能失去生命喔！', 'ok': '確定',
    'noStages': '地圖上沒有關卡。', 'fullScoreButTimeout': '你拿到滿分，但時間用完了！',
    'confirmGameOverDialogTimeout': '時間用完了，請再試一次！', 'settings': '設定', 'volumeMusic': '音樂音量',
    'volumeSFX': '音效音量', 'restrictionsAllOfLong': '要符合以下條件才能打開：', 'restrictionsAnyOfLong': '要符合其中一個條件才能打開：',
    'restrictionsAllOf': '全部符合：', 'restrictionsAnyOf': '符合其一：', 'unstarted': '未開始', 'opened': '進行中',
    'completed': '已完成', 'cleared': '已過關', 'missingContent': '這一站沒有內容！'})
d['a11y'].update({
    'buttonFinish': '結束地圖', 'close': '關閉', 'yourResult': '得分 @score / @total', 'locked': '未開啟', 'cleared': '已過關',
    'stageButtonLabel': '關卡：@stagelabel', 'movedToStage': '移動到 @stagelabel', 'stageUnlocked': '@stagelabel 已開啟。',
    'toolbarFallbackLabel': '世界動物探險地圖', 'enterFullscreen': '全螢幕', 'exitFullscreen': '離開全螢幕',
    'applicationDescription': '地圖'})

PATH.write_text(json.dumps(d, ensure_ascii=False), encoding='utf-8')

h5p = json.loads((ROOT / 'h5p/main/h5p.json').read_text(encoding='utf-8'))
h5p.update({'title': '世界動物探險地圖', 'extraTitle': '世界動物探險地圖', 'language': 'zh-hant', 'defaultLanguage': 'zh-hant'})
(ROOT / 'h5p/main/h5p.json').write_text(json.dumps(h5p, ensure_ascii=False), encoding='utf-8')
print('完成：', [e['label'] for e in els])
