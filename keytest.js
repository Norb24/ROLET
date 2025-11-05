
const { REST, Routes, SlashCommandBuilder } = require('discord.js');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://zbnawilfhfhbdenorywy.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpibmF3aWxmaGZoYmRlbm9yeXd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIzNTg5ODQsImV4cCI6MjA3NzkzNDk4NH0.DZ9V2lz9rkU9EyYeYDvgHIAWfmgVJxhf_oasvXOkz-4'
);

module.exports = (bot) => {
  const commands = [
    new SlashCommandBuilder()
      .setName('generatekey')
      .setDescription('Generates a key and sends it in DM')
      .addUserOption(option => option.setName('user').setDescription('The user to send the key to').setRequired(true)),

    new SlashCommandBuilder()
      .setName('verifykey')
      .setDescription('Verify a key or list keys of a user')
      .addStringOption(option => option.setName('key').setDescription('The key to verify'))
      .addUserOption(option => option.setName('user').setDescription('The user to list keys for')),

    new SlashCommandBuilder()
      .setName('blacklist')
      .setDescription('Blacklist all keys of a user')
      .addUserOption(option => option.setName('user').setDescription('The user to blacklist').setRequired(true)),

    new SlashCommandBuilder()
      .setName('whitelist')
      .setDescription('Whitelist all keys of a user')
      .addUserOption(option => option.setName('user').setDescription('The user to whitelist').setRequired(true)),

    new SlashCommandBuilder()
      .setName('delegatekey')
      .setDescription('Delegate a key to another user')
      .addStringOption(option => option.setName('key').setDescription('The key to delegate').setRequired(true))
      .addUserOption(option => option.setName('user').setDescription('The new owner').setRequired(true)),

    new SlashCommandBuilder()
      .setName('deletekey')
      .setDescription('Delete a key from the database')
      .addStringOption(option => option.setName('key').setDescription('The key to delete').setRequired(true))
  ].map(cmd => cmd.toJSON());

  const rest = new REST({ version: '10' });

  bot.once('ready', async () => {
    try {
      await rest.setToken(bot.token);
      await rest.put(Routes.applicationCommands(bot.user.id), { body: commands });
      console.log('Commands registered!');
    } catch (error) {
      console.error('Failed to register commands:', error);
    }
  });

  bot.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    try { if (!interaction.deferred && !interaction.replied) await interaction.deferReply({ ephemeral: true }); } catch {}

    try {
      if (interaction.commandName === 'generatekey') {
        const targetUser = interaction.options.getUser('user');
        const key = generateKey(18);
        const createdAt = new Date().toISOString();

        const { data, error } = await supabase
          .from('Key')
          .insert([{ License: key, Owner: targetUser.id, Created: createdAt, Status: 'Whitelisted' }])
          .select(); // select returns inserted row

        if (error) return interaction.editReply({ content: `Error generating key: ${error.message}` });

        try { await targetUser.send(`Your new key: \`${key}\``); } catch {}
        await interaction.editReply({ content: `Key sent to ${targetUser.tag}` });
      }

      if (interaction.commandName === 'verifykey') {
        const inputKey = interaction.options.getString('key');
        const targetUser = interaction.options.getUser('user');

        if (inputKey) {
          const { data: keyData, error } = await supabase
            .from('Key')
            .select('*')
            .eq('License', inputKey)
            .single();

          if (error || !keyData) return interaction.editReply({ content: 'Key not found.' });

          await interaction.editReply({
            content: `Key: \`${keyData.License}\`\nOwner ID: ${keyData.Owner}\nCreated: ${new Date(keyData.Created).toLocaleString()}\nStatus: ${keyData.Status}`
          });
        } else if (targetUser) {
          const { data: keys, error } = await supabase
            .from('Key')
            .select('*')
            .eq('Owner', targetUser.id);

          if (error || !keys || keys.length === 0) return interaction.editReply({ content: 'No keys found for this user.' });

          const list = keys
            .sort((a, b) => new Date(a.Created) - new Date(b.Created))
            .map(k => `\`${k.License}\` | Created: ${new Date(k.Created).toLocaleString()} | Status: ${k.Status}`)
            .join('\n');

          await interaction.editReply({ content: `Keys for ${targetUser.tag}:\n${list}` });
        } else {
          await interaction.editReply({ content: 'Provide either a key or a user.' });
        }
      }

      if (interaction.commandName === 'blacklist' || interaction.commandName === 'whitelist') {
        const targetUser = interaction.options.getUser('user');
        const status = interaction.commandName === 'blacklist' ? 'Blacklisted' : 'Whitelisted';

        const { error } = await supabase
          .from('Key')
          .update({ Status: status })
          .eq('Owner', targetUser.id);

        if (error) return interaction.editReply({ content: `Failed to update status: ${error.message}` });

        await interaction.editReply({ content: `${targetUser.tag} keys set to ${status}` });
      }

      if (interaction.commandName === 'delegatekey') {
        const key = interaction.options.getString('key');
        const newOwner = interaction.options.getUser('user');

        const { data, error } = await supabase
          .from('Key')
          .update({ Owner: newOwner.id })
          .eq('License', key)
          .select(); // select returns updated row

        if (error || !data || data.length === 0) return interaction.editReply({ content: `Failed to delegate key: ${error?.message || 'Key not found.'}` });

        await interaction.editReply({ content: `Key \`${key}\` delegated to ${newOwner.tag}` });
      }

      if (interaction.commandName === 'deletekey') {
        const key = interaction.options.getString('key');

        const { data, error } = await supabase
          .from('Key')
          .delete()
          .eq('License', key)
          .select(); // select returns deleted row

        if (error || !data || data.length === 0) return interaction.editReply({ content: `Failed to delete key: ${error?.message || 'Key not found.'}` });

        await interaction.editReply({ content: `Key \`${key}\` has been deleted.` });
      }

    } catch (err) {
      console.error('Command error:', err);
      try { if (!interaction.replied) await interaction.editReply({ content: 'An unexpected error occurred.' }); } catch {}
    }
  });

  function generateKey(length = 18) {
    let result = '';
    for (let i = 0; i < length; i++) result += Math.floor(Math.random() * 10);
    return result;
  }
};
