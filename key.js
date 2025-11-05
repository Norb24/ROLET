const { createClient } = require('@supabase/supabase-js');
const path = require('path');

module.exports = (bot) => {
  const config = require(path.join(__dirname, '..', 'Storage', 'token.json'));

  const SUPABASE_URL = config.SUPABASE_URL;
  const SUPABASE_KEY = config.SUPABASE_KEY;
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  const PREFIX = "?";

  bot.on('messageCreate', async (message) => {
    if (!message.content.startsWith(PREFIX) || message.author.bot) return;

    const [COMMAND, ...args] = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const cmd = COMMAND.toLowerCase();

    if (cmd === 'ping') {
      message.channel.send('Pong!');
    }
  });
};
