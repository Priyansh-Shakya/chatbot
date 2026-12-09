
## Notations
opt = optional




## Users
Table: users (profiles)
- id: FK supabase auth.users(id)
- name
- email
- subscription_id: //subscriptions is another table , this is a FK
- fcm_token: //if notification on web are configured , no need for now , later!!


## Personas
Table: persona (User's different chat identities)
- id: uuid
- user_id: FK user.id
- name: str // user's persona name used in chat
- discription: str // full discription (might as well seperate it into multiple fields like: behaviour , physical appearance so that we can use it for generating images directly)
- image_url: (opt) // for showing and using in images (if image-to-image is used, elase discription will do)
- age: int //allthough age would be a part of discription , i think we can make it a seperate variable too if we gonna enforce nsfw rules on personas too.



## Character
table: characters (UGC material)
- char_id: uuid
- creator_id: FK user.id
- name
- personality
- appearance (split discription into two here)
- scenario: str , starting base scenario which initiates chat
- tag: ENUM(nsfw , sfw)
- image_url: character card banner image(character image)
- created_at
- updated_at
- likes: opt , if we go more into community stuff.
- char_tags: Array //if we are gonna implement filters for searching like janitor ai(nsfw , sfw , male , female , anime , human , fluf , etc)
- is_lore: boolean // Entries go to lorebook table.



## Chats
table: chat
- id: uuid
- character_id: FK characters.char_id
- user_id: i doubt if we need it but i guess for auth purpose and validating if persona belongs to this user, we should keep it.
- persona: persona.id
- created_at

> create Index for chat table


## Messages
table: messages (all messages which will be filtered by chat id)
- msg_id: uuid
- chat_id: FK chat.id
- role: ENUM(user , ai)
- message: str //actual user or ai chat message
- created_at: opt


## Subscriptions
table: subscriptions
I am not very good with payment and gateway stuff so i will leave this one to you, just general fields as per my understanding:
- id: uuid
- user_id: FK users.id
- plan: ENUM(basic , pro , pro+ ...)
- txn_ref etc ...


## State
table: state
I dont know if this sould be part of chats or messages or some other table as one field instead of being a seperate table, but for now to keep things seperate i made it as a seperate table.
State seems to be a per message changing field so i guess creating a seperate table for it is not ideal , just see the fields though.
- id: uuid
- character_id: FK charracter.char_id
- chat_id: FK chat.id
- message_id: opt // i dont know if we need it
- clothes: json{top: ... , bottom: ... , underwears: [] , extras: [glasses, hat , cap , chain , etc ]}
- tasks: json{task: "..." , creator: "defines who created this task, if user asked for doing this , or character asked user to do this, allthough character asking user is not important, other way around is"}
- promises: json{promis:"..." , who_to_whome:...} //i didnt give much thought into it so we would need planning here.
- mood: ENUM(warm , neutral , good, happy , sad, horny , amused ...)//or maybe , no enum , let AI write whatever it wants.
- relationship_with_user: ...



## Lorebook
table: lorebook
- id:uuid
- character_id: character.char_id
- trigger: ...
- effect: ...
- gamified_fields: json{key: ...(optional) , effect: ... , occurance: (per message , key based)} //maybe we dont need this field , above ones are doign same , i just wanted something which can handle case where every respose does that but changes content (visual novel: date time fields should show every response with updates if needed , so ...)