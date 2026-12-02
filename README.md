<p align="center">
  <a href="https://commitathens.com"><img src=".github/readme/banner-2.png" alt="Commit Athens. Build what you love, with people you just met." width="100%"></a>
</p>

<p align="center">
  <a href="https://commitathens.com"><img src="https://img.shields.io/badge/commitathens.com-0C0C0C?style=for-the-badge" alt="commitathens.com"></a>
  <a href="https://luma.com/a2wqs1l3"><img src="https://img.shields.io/badge/Register_on_Luma-FF5A3C?style=for-the-badge" alt="Register on Luma"></a>
  <a href="https://discord.com/invite/spdqrb6WPa"><img src="https://img.shields.io/badge/Discord-BCD8FA?style=for-the-badge&logo=discord&logoColor=171512" alt="Discord"></a>
  <a href="https://www.instagram.com/commitathens/"><img src="https://img.shields.io/badge/Instagram-FFC9D4?style=for-the-badge&logo=instagram&logoColor=171512" alt="Instagram"></a>
</p>

<br>

**Commit Athens is a free evening hackathon in Athens, run by students.** Come with friends or come alone and we'll put you in a team. A few hours later, every team shows what it made on the big screen. Half the room has never written code, and that's fine.

This repo is where the projects live after the night.

<br>

## <img src=".github/readme/star.svg" height="26" align="top"> How the night goes

<p align="center"><img src=".github/readme/the-night.png" alt="Meet: bring your team, or come alone and we find you one. Build: a few hours, any tool you like, it has to run. Show: every team on the big screen, working or not." width="100%"></p>

No idea needed, your team picks one in the first ten minutes. AI tools are allowed. What you build belongs to your team.

<br>

## <img src=".github/readme/circle.svg" height="26" align="top"> What got built

The first Commit Athens, Saturday 10 October 2026. One afternoon, 23 people, 5 teams.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src=".github/readme/works/parliament-matrix.webp" alt="Parliament Matrix">
      <h3>Parliament Matrix</h3>
      <sub>by NAMPAI</sub><br>
      Where each party in parliament stands on a topic, side by side.
    </td>
    <td width="50%" valign="top">
      <img src=".github/readme/works/campuslife.webp" alt="Campuslife.gr">
      <h3>Campuslife.gr</h3>
      <sub>by Campuslife</sub><br>
      A student helper for life on campus: perks, today's announcements, study groups.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="teams/assemblie"><img src=".github/readme/works/assemblie.webp" alt="Assemblie"></a>
      <h3><a href="teams/assemblie">Assemblie</a></h3>
      <sub>by PhyniX</sub><br>
      Team rooms you join with a QR code, with chat, polls and a task board. <a href="https://assemblie.link">Try it</a>.
    </td>
    <td width="50%" valign="top">
      <img src=".github/readme/works/traveldaddy.webp" alt="Travel Daddy">
      <h3>Travel Daddy</h3>
      <sub>by Travel Daddy</sub><br>
      A dark globe of the places you've saved. Pick a city from its photos and pin it.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src=".github/readme/works/one-ace.webp" alt="ONE ACE">
      <h3>ONE ACE</h3>
      <sub>by THE ACES</sub><br>
      A casino-inspired 2D platformer. A poker-chip gentleman with a sword against a playing-card boss.
    </td>
    <td width="50%" valign="top">
      <a href="https://luma.com/a2wqs1l3"><img src=".github/readme/works/yours-next.webp" alt="Commit Athens 2. Yours next."></a>
      <h3><a href="https://luma.com/a2wqs1l3">Register on Luma</a></h3>
      <sub>FRI 4 DECEMBER</sub><br>
      Commit Athens 2, at SuiHub Athens.
    </td>
  </tr>
</table>

<br>

## <img src=".github/readme/triangle.svg" height="26" align="top"> Put your project here

**The easy way.** At the end of building, your team captain adds the project at [commitathens.com/vote](https://commitathens.com/vote) with a link to a public repo. After the night we bring it in here, into its own folder under `teams/`, with your names on it.

**Do it yourself.** Open a pull request that adds your own folder under `teams/`. Start from [`teams/_template/README.md`](teams/_template/README.md).

<details>
<summary><b>No git? Use the website</b></summary>
<br>

1. Open the [`teams`](teams) folder on GitHub.
2. Click **Add file**, then **Create new file**.
3. In the name box type `your-team-name/README.md` and paste in the filled-in template.
4. Click **Propose changes**. GitHub makes a copy for you and opens a pull request.
5. In that pull request, use **Add file**, then **Upload files**, inside your folder to drag in the rest of your project.

</details>

<details>
<summary><b>With git</b></summary>
<br>

Fork this repo on GitHub first, then:

```bash
git clone https://github.com/YOUR-NAME/commit-athens.git
cd commit-athens
cp -r teams/_template teams/your-team-name
# fill in teams/your-team-name/README.md and add your code
git add teams/your-team-name
git commit -m "Add your-team-name"
git push
```

Then open a pull request from your fork.

</details>

<br>

## <img src=".github/readme/square.svg" height="26" align="top"> House rules

- Only touch your own team's folder.
- Never commit API keys or passwords. Put fake ones in a `.env.example` instead.
- Your project belongs to your team, under the MIT license unless your folder says otherwise.
- Be kind to each other. [Code of conduct](https://commitathens.com/code-of-conduct).

<br>

<p align="center">
  <a href="https://luma.com/a2wqs1l3"><img src=".github/readme/next.png" alt="Yours next. commitathens.com" width="100%"></a>
</p>

<p align="center"><sub>Run by students, at <a href="https://suihubathens.io">SuiHub Athens</a>.</sub></p>
