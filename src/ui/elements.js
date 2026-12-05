export const el = id => document.getElementById(id);
export const ui = Object.fromEntries([
  'balance', 'locked', 'round', 'speech', 'speaker', 'quote', 'table', 'stamp',
  'childScore', 'grandScore', 'bets', 'wager', 'stakeTitle', 'steps1', 'minus', 'plus',
  'steps2', 'minus2', 'plus2', 'all', 'hint', 'act', 'finish', 'guide', 'duet',
  'childLine', 'grandLine', 'ending', 'endHeading', 'endStory', 'endAmount', 'endDelta',
  'endRank', 'endTitleNo', 'endDate', 'endCaption', 'purseLabel', 'purseWrap', 'playerNameForm', 'playerNameInput', 'playerNameSave', 'playerNamePrinted', 'playerNameText', 'playerNameActions', 'playerNameEdit', 'playerNameKeep', 'homeScreen', 'gamePage', 'startGameBtn', 'langBtn', 'langDialog', 'langClose', 'langGrid', 'langModalTitle', 'homeTitleA', 'homeTitleB', 'homeTag', 'homeChat', 'gameTitleA', 'gameTitleB', 'help', 'scoreChildLbl', 'scoreYouLbl', 'scoreGrandLbl', 'duetChildLbl', 'duetGrandLbl', 'lblWinRate', 'lblTotalRounds', 'lblMaxStreak', 'lblBestRole', 'lblMaxSingle', 'lblWinMoney', 'lblLossMoney', 'lblNetMoney', 'endFootTitle', 'pushSmall', 'pushMain', 'guideTitle', 'guideLead', 'guideP1', 'guideP2', 'guideRolesTitle', 'arrowStrong', 'arrowWeak', 'guideRoleList', 'guideNotes', 'understood', 'winBarWin', 'winBarDraw', 'winBarLoss',
  'totalRounds', 'wdlDetail', 'maxStreakVal', 'bestRoleVal', 'maxSingleVal',
  'wins', 'losses', 'draws', 'winRate', 'winMoney', 'lossMoney', 'netMoney',
  'registrationStatus', 'homeRanking', 'resultRanking', 'resultShare', 'announcement', 'arena', 'scores', 'streak', 'loseTag', 'confetti',
  'cutin', 'cutSfx', 'cutOwner', 'cutRole', 'cutMult', 'kakuhenBlackout', 'slowmoOverlay', 'slowmoText', 'freezeOverlay', 'preBadge', 'preBadgeSub', 'preBadgeMain', 'pushJudgeBtn', 'multSmash', 'moneyPop',
  'pressureBanner', 'pressureVignette', 'fxFlash', 'resultBanner', 'resSub', 'resMain', 'resSub2', 'sound', 'ratePill', 'rulePill', 'play'
].map(id => [id, el(id)]));
