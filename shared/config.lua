Config = {}

Config.serverConvars = {
    { name = 'Age_Rating' },
    { name = 'CAD/MDT' },
    { name = 'Civilian' },
    { name = 'Discord', link = true },
    { name = 'ERS' },
    { name = 'ERS_Roleplay' },
    { name = 'Main_Departments' },
    { name = 'SmartFiresV2' },
    { name = 'Support_Departments' },
    { name = 'Support_Departments_for_Verified_Members' },
    { name = 'Website', link = true }
}

Config.serverNameConvars = { 'sv_projectName', 'sv_hostname' }
Config.serverDescriptionConvar = 'sv_projectDesc'

Config.serverRules = {
    [[Title 1. Crimes Against The Public
Laws for Interaction with Peds]],

    [[(1)01. Illegal Discharge of a Firearm
(NO Random Shooting)
You may not shoot randomly in any area of the state without a valid roleplay reason.
Charges - Misdemeanor class B]],

    [[(1)02. Assault With A Deadly Weapon
(NO Killing Locals)
You may not kill any NPC by using guns, vehicles, or any other means without a valid roleplay reason.
Charges - Misdemeanor class A]],

    [[(1)03. Reckless Driving
(NO GTA Driving)
You may not drive in any way that is not realistic. That includes driving in the opposite lane of travel, hitting other vehicles, breaking server speed regulations, etc.
Charges - Misdemeanor class B]],

    [[Title 2. Crimes Against the Peace and Order
Laws for Conduct and Identity]],

    [[(2)01. Disorderly Conduct
(NO Trolling/NITRP/FailRP/Engaging with Griefers)
You must be actively roleplaying as a first responder when you are on the server. Trolling, disregarding roleplay, or engaging with trollers will not be tolerated.
Charges - Misdemeanor class A]],

    [[(2)02. Criminal Anarchy
(NO CivRP, LifeRP, JobRP, AnimalRP)
You may not roleplay as anything else than a first responder when you are in the city.
Charges - Misdemeanor class B]],

    [[(2)03. Impersonating a First Responder
(NO Underage/Immaturity)
You may not participate in the community if you are immature or under an appropriate age to be in this community.
Charges - Felony class A]],

    [[(2)04. Neglect or Refusal to Communicate
(Microphone Needed/English through all channels)
You must have a working microphone at all times while on the server. Additionally, you may only communicate in English in any public setting, this includes all voice and chat means.
Charges - Misdemeanor class B]],

    [[(2)05. Possession of a Fake ID
(NO Famous/Political/Non-RP Appropriate Name)
It is unlawful for any person to use a Trademark/Copyrighted or political name within the State.
Charges - Misdemeanor class B
A person who fails to change their unlawful name upon request is guilty of a Class B misdemeanor.]],

    [[Title 3. Crimes Against the Public Justice
Laws for Interaction with Officers]],

    [[(3)01. Assault
(NO Racism, Bullying, CyberStalking, Harassment)
You must respect the members of this community. Any type of racism, bullying, cyberstalking, or harassment will not be tolerated.
Charges - Felony class A]],

    [[(3)02. Battery to First Responders
(NO Hurting other First Responders)
You must avoid damaging other members of your community through firearms, melee weapons, vehicles, and any other means.
Charges - Felony class D]],

    [[(3)03. Homicide
(NO RDM, VDM)
You may not kill other members of the community through the use of firearms, melee weapons, vehicles, and any other means. RDM and VDM will not be tolerated.
Charges - Felony class C]],

    [[Title 4. Crimes Against the State
Laws for Server and Staff]],

    [[(4)01. Terrorism
(NO Modding/Hacking)
You may not use any mods or hacking tools that will affect negatively the experience of our members. Using these tools will result in the highest of punishments.
Charges - Felony class A]],

    [[(4)02. Treason
(NO Advertising of other servers)
You may not advertise any other servers or communities to any member of Phoenix Protocol through any means of communication. This includes in-game conversations, text, discord messages, and discord private messages.
Charges - Felony class A]],

    [[(4)03. Impersonating Staff or Administration
(NO Fake Staff/Admin)
You may not pretend to be a Staff member or a member of the Administration of Phoenix Protocol.
Charges - Felony class B]],

    [[(4)04. Fleeing and Eluding a Staff Member
(NO Running Away from Green Lights)
You must stop and interact with Staff when a Staff Member is after you with their Green Lights on. Green lights will pause all roleplay until instructed otherwise by Staff handling the scene.
Charges - Misdemeanor class A]],

    [[(4)05. Obstruction of Justice
(NO getting involved while Green Lights or Staff is on Scene)
You may not get self-attached to a scene that has green lights on. You may not disturb a Staff member when performing in their Staff capacity during a scene.
Charges - Misdemeanor class A]],

    [[(4)06. Obstruction of Administration
(NO Disturbing Admin/Developers)
You may not disturb any Game Administrator, member of the Board of Directors, or Developers while they are in the game. You may not get in their vehicles, you may not initiate an unwanted conversation, and you may not interrupt their duties.
Charges - Misdemeanor class A]],

    [[Title 5. Crimes Against the Institutions
Laws for Departments]],

    [[(5)01. Unlawful Possession of a Firearm
(MUST use Proper Equipment)
You must use equipment appropriate for your active role in the city. If you are performing as a Law Enforcement Officer, you must have your regulatory weapons obtained through the F11 menu. If you are performing as a Support Department, you MAY NOT have any firearms, taser, or other equipment that is exclusive to Law Enforcement.
Charges - Misdemeanor class A]],

    [[(5)02. Failure to Comply with Chain of Command
(NO Ignoring CoC)
You must follow the instructions provided by the Chain of Command of the department you belong to. You may not skip the Chain of Command by attempting to communicate directly to high-ranking officers without a legitimate reason.
Charges - Felony class D]],

    [[(5)03. Badge Transparency Act
(MUST have Agency and Callsign on License Plate)
You must have your department and callsign displayed on your license plate in all of the vehicles that you operate on the server.
Charges - Misdemeanor class B]],

    [[(5)04. Illegal Modification of Agency-Issued Vehicles
(Keep Cars Realistic)
You must keep your vehicle realistic. Unrealistic modifications or modifications that break the roleplay immersion are forbidden.
Charges - Misdemeanor class B]]
}

Config.discordUpdates = {
    botTokenConvar = 'ls_bot_token',
    refreshSeconds = 60,
    fetchLimit = 10,
    messageLimit = 3,
    feeds = {
        { key = 'cityupdates', label = 'City Announcements', channelConvar = 'ls_city_channel' },
        { key = 'devupdates', label = 'Development Updates', channelConvar = 'ls_dev_channel' },
        { key = 'weazlenews', label = 'Weazel News', channelConvar = 'ls_weazel_channel' }
    }
}