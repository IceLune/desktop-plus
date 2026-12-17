import { tr } from '../../lib/i18n'
import * as React from 'react'

import { encodePathAsUrl } from '../../lib/path'

const CodeImage = encodePathAsUrl(__dirname, 'static/code.svg')
const TeamDiscussionImage = encodePathAsUrl(
  __dirname,
  'static/github-for-teams.svg'
)
const CloudServerImage = encodePathAsUrl(
  __dirname,
  'static/github-for-business.svg'
)

export class TutorialWelcome extends React.Component {
  public render() {
    return (
      <div id="tutorial-welcome">
        <div className="header">
          <h1>{tr('Welcome to Desktop Plus')}</h1>
          <p>
            {tr(
              'Use this tutorial to get comfortable with Git, GitHub, and Desktop Plus.'
            )}
          </p>
        </div>
        <ul className="definitions">
          <li>
            <img src={CodeImage} alt={tr('Html syntax icon')} />
            <p>
              <strong>Git</strong>
              {tr(' is the version control system.')}
            </p>
          </li>
          <li>
            <img
              src={TeamDiscussionImage}
              alt={tr('People with discussion bubbles overhead')}
            />
            <p>
              <strong>GitHub</strong>
              {tr(' is where you store your code and collaborate with others.')}
            </p>
          </li>
          <li>
            <img src={CloudServerImage} alt={tr('Server stack with cloud')} />
            <p>
              <strong>Desktop Plus</strong>
              {tr(' helps you work with GitHub locally.')}
            </p>
          </li>
        </ul>
      </div>
    )
  }
}
