export default String.raw`# Authoring prerequisite only. Never include the review or source pictures in a return.
def verify_photo_review():
    import json
    from pathlib import Path
    message = 'Stop. Request opposite photos and wait for explicit upload completion before building. Read PROMPT.md.'
    try:
        data = json.loads(Path(__file__).with_name('photo-review.json').read_text(encoding='utf-8'))
    except (OSError,ValueError):
        raise SystemExit(message)
    if type(data) is not dict or data.get('confirmed') is not True:
        raise SystemExit(message)
    views = data.get('views')
    if type(views) is not list or not all(type(v) is str and len(v.strip())>=4 for v in views) or len({v.strip().casefold() for v in views}) < 2:
        raise SystemExit(message)
    if data.get('activity') not in ('quiet','everyday','busy'):
        raise SystemExit('Choose quiet, everyday or busy activity in photo-review.json.')
    return data['activity']
street_activity = verify_photo_review()
`
