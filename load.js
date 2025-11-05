const { Client, GatewayIntentBits } = require('discord.js');
const path = require('path');

const config = require(path.join(__dirname, '..', 'Storage', 'token.json'));

const bot = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

require(path.join(__dirname, '..', 'Key', 'key'))(bot);

bot.once('ready', () => {
  console.log('Ready For The Cash 💳');
});

bot.login(config.BOT_TOKEN);
