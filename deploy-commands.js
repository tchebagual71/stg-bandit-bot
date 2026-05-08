require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Search and play an STG Bandit song in your voice channel')
    .addStringOption((opt) =>
      opt.setName('song').setDescription('Song name to search for').setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip the current song'),
  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop playback, clear the queue, and disconnect'),
  new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Show the current song queue'),
  new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Show what is currently playing'),
].map((cmd) => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  console.log('Registering slash commands...');
  await rest.put(Routes.applicationCommands(process.env.DISCORD_CLIENT_ID), {
    body: commands,
  });
  console.log('Slash commands registered globally. May take up to 1 hour to appear in all servers.');
})().catch(console.error);
