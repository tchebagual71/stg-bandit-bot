require('dotenv').config();
// Point @discordjs/voice to the bundled ffmpeg binary
process.env.FFMPEG_PATH = require('ffmpeg-static');

const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  NoSubscriberBehavior,
} = require('@discordjs/voice');
const play = require('play-dl');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

// Per-guild state: { queue: Song[], player: AudioPlayer, connection: VoiceConnection, current: Song|null }
const guilds = new Map();

function getState(guildId) {
  if (!guilds.has(guildId)) {
    guilds.set(guildId, { queue: [], player: null, connection: null, current: null });
  }
  return guilds.get(guildId);
}

function cleanup(guildId) {
  const state = guilds.get(guildId);
  if (!state) return;
  state.queue = [];
  state.current = null;
  state.player?.stop(true);
  state.connection?.destroy();
  guilds.delete(guildId);
}

async function playSong(guildId, song) {
  const state = getState(guildId);
  state.current = song;
  try {
    const stream = await play.stream(song.url);
    const resource = createAudioResource(stream.stream, { inputType: stream.type });
    state.player.play(resource);
  } catch (err) {
    console.error(`[play] "${song.title}":`, err.message);
    playNext(guildId);
  }
}

function playNext(guildId) {
  const state = getState(guildId);
  if (state.queue.length === 0) {
    state.current = null;
    // Auto-disconnect after 60 s of silence
    setTimeout(() => {
      const s = guilds.get(guildId);
      if (s && !s.current) cleanup(guildId);
    }, 60_000);
    return;
  }
  playSong(guildId, state.queue.shift());
}

function initPlayer(guildId, voiceChannel, guild) {
  const state = getState(guildId);
  state.connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId,
    adapterCreator: guild.voiceAdapterCreator,
    selfDeaf: true,
  });
  state.player = createAudioPlayer({
    behaviors: { noSubscriber: NoSubscriberBehavior.Pause },
  });
  state.connection.subscribe(state.player);
  state.player.on(AudioPlayerStatus.Idle, () => playNext(guildId));
  state.player.on('error', (err) => {
    console.error('[player]', err.message);
    playNext(guildId);
  });
}

function songEmbed(title, song) {
  const embed = new EmbedBuilder()
    .setColor(0x1db954)
    .setTitle(title)
    .setDescription(`**[${song.title}](${song.url})**`)
    .addFields({ name: 'Duration', value: song.duration, inline: true });
  if (song.thumbnail) embed.setThumbnail(song.thumbnail);
  return embed;
}

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName, guildId } = interaction;

  // ── /play ──────────────────────────────────────────────────────────────────
  if (commandName === 'play') {
    const query = interaction.options.getString('song', true);
    const voiceChannel = interaction.member?.voice?.channel;

    if (!voiceChannel) {
      return interaction.reply({ content: 'Join a voice channel first!', ephemeral: true });
    }

    await interaction.deferReply();

    let results;
    try {
      results = await play.search(`stg bandit ${query}`, {
        limit: 1,
        source: { youtube: 'video' },
      });
    } catch (err) {
      console.error('[search]', err.message);
      return interaction.editReply('Search failed — please try again in a moment.');
    }

    if (!results.length) {
      return interaction.editReply(`No results found for **${query}** — try a different title.`);
    }

    const video = results[0];
    const song = {
      title: video.title ?? 'Unknown Title',
      url: video.url,
      duration: video.durationRaw ?? '?:??',
      thumbnail: video.thumbnails?.[0]?.url ?? null,
    };

    const state = getState(guildId);
    if (!state.connection) {
      initPlayer(guildId, voiceChannel, interaction.guild);
    }

    if (state.current) {
      state.queue.push(song);
      const embed = songEmbed('Added to Queue', song);
      embed.addFields({ name: 'Position', value: `#${state.queue.length}`, inline: true });
      return interaction.editReply({ embeds: [embed] });
    }

    await playSong(guildId, song);
    return interaction.editReply({ embeds: [songEmbed('Now Playing', song)] });
  }

  // ── /skip ──────────────────────────────────────────────────────────────────
  if (commandName === 'skip') {
    const state = guilds.get(guildId);
    if (!state?.current) {
      return interaction.reply({ content: 'Nothing is playing.', ephemeral: true });
    }
    const skipped = state.current.title;
    state.player.stop();
    return interaction.reply(`Skipped **${skipped}**.`);
  }

  // ── /stop ──────────────────────────────────────────────────────────────────
  if (commandName === 'stop') {
    if (!guilds.has(guildId)) {
      return interaction.reply({ content: 'The bot is not in a voice channel.', ephemeral: true });
    }
    cleanup(guildId);
    return interaction.reply('Stopped and disconnected.');
  }

  // ── /queue ─────────────────────────────────────────────────────────────────
  if (commandName === 'queue') {
    const state = guilds.get(guildId);
    if (!state?.current && !state?.queue.length) {
      return interaction.reply({ content: 'The queue is empty.', ephemeral: true });
    }
    const lines = [];
    if (state.current) {
      lines.push(`**Now Playing:** ${state.current.title} \`${state.current.duration}\``);
    }
    state.queue.slice(0, 10).forEach((s, i) => {
      lines.push(`${i + 1}. ${s.title} \`${s.duration}\``);
    });
    if (state.queue.length > 10) {
      lines.push(`_...and ${state.queue.length - 10} more_`);
    }
    const embed = new EmbedBuilder()
      .setColor(0x1db954)
      .setTitle('Queue')
      .setDescription(lines.join('\n'));
    return interaction.reply({ embeds: [embed] });
  }

  // ── /nowplaying ────────────────────────────────────────────────────────────
  if (commandName === 'nowplaying') {
    const state = guilds.get(guildId);
    if (!state?.current) {
      return interaction.reply({ content: 'Nothing is playing right now.', ephemeral: true });
    }
    return interaction.reply({ embeds: [songEmbed('Now Playing', state.current)] });
  }
});

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
});

client.login(process.env.DISCORD_TOKEN);
