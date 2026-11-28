from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.schemas.questions import QuestionCreate
from app import models
from app.models.enums import MatchingSide

def create_question(db: Session, question: QuestionCreate):
    match question.type:
        case "single_choice":
            return create_choice_queston(db, question)
        case "multiple_choice":
            return create_choice_queston(db, question)
        case "text_input":
            return create_text_input(db, question)
        case "matching":
            return create_matching(db, question)
        case "ordering":
            return create_ordering(db, question)
        case "parameterized_task":
            return create_parameterized_task(db, question)

def create_parameterized_task(db: Session, question: QuestionCreate):
    names = [param.name for param in question.parameters]
    if len(names) != len(set(names)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Имена параметров не должны повторяться",
        )
    for param in question.parameters:
        if param.min_value > param.max_value:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"У параметра '{param.name}' min_value не может быть больше max_value",
            )
    db_question = models.Question(
        text=question.text,
        type=question.type,
        parameterized_task=models.ParameterizedTask(
            template=question.template,
            answer_formula=question.answer_formula,
            parameters=[
                models.TaskParameter(
                    name=param.name,
                    min_value=param.min_value,
                    max_value=param.max_value,
                )
                for param in question.parameters
            ],
        ),
    )
    db.add(db_question)
    db.commit()
    db.refresh(db_question)
    _ = db_question.parameterized_task.parameters
    return db_question

def create_ordering(db: Session, question: QuestionCreate):
    if len(question.items) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Вариантов ответа должно быть больше 1"
        )

    db_question = models.Question(
        type = question.type,
        text = question.text,
        ordering_items  = [
            models.OrderingItem(
                value = item.value,
                correct_position = item.correct_position
            )
            for item in question.items
        ]
    )

    db.add(db_question)
    db.commit()
    db.refresh(db_question)
    _ = db_question.ordering_items 
    return db_question

def create_matching(db: Session, question: QuestionCreate):
    if not question.left_items or len(question.left_items) != len(question.right_items):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Количество левых и правых элементов должно совпадать и быть больше 0",
        )
    left_items = [
        models.MatchingItem(value=item.value, side=MatchingSide.left)
        for item in question.left_items
    ]
    right_items = [
        models.MatchingItem(value=item.value, side=MatchingSide.right)
        for item in question.right_items
    ]
    db_question = models.Question(
        text=question.text,
        type=question.type,
        matching_items=left_items + right_items,
    )
    pairs = [
        models.MatchingPair(left_item=left, right_item=right)
        for left, right in zip(left_items, right_items)
    ]
    db.add(db_question)
    db.add_all(pairs)
    db.commit()
    db.refresh(db_question)
    return {
        "id": db_question.id,
        "text": db_question.text,
        "type": db_question.type,
        "left_items": [
            {"id": item.id, "value": item.value}
            for item in left_items
        ],
        "right_items": [
            {"id": item.id, "value": item.value}
            for item in right_items
        ],
        "pairs": [
            {
                "id": pair.id,
                "left_item_id": pair.left_item_id,
                "right_item_id": pair.right_item_id,
            }
            for pair in pairs
        ],
    }
    

def create_text_input(db: Session, question: QuestionCreate):
    db_question = models.Question(
        text=question.text,
        type=question.type,
        answer_options=[
            models.AnswerOption(
                value=option,
                is_correct=True,
            )
            for option in question.correct_answers
        ],
    )
    db.add(db_question)
    db.commit()
    db.refresh(db_question)
    _ = db_question.answer_options
    return db_question

def create_choice_queston(db: Session, question: QuestionCreate):
    count_correct_answer = 0
    for option in question.options:
        if option.is_correct:
            count_correct_answer+=1

    if (question.type == "single_choice" 
        and count_correct_answer!=1):
        raise HTTPException(
            status_code = status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Может быть только один правильный отвтет"
        )

    if (question.type == "multiple_choice" 
            and count_correct_answer==0):
            raise HTTPException(
                status_code = status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Должен быть хотя бы один правильный ответ"
            )

    db_question = models.Question(
            text=question.text,
            type=question.type,
            answer_options=[
                models.AnswerOption(
                    value=option.value,
                    is_correct=option.is_correct,
                )
                for option in question.options
            ],
        )
    db.add(db_question)
    db.commit()
    db.refresh(db_question)
    _ = db_question.answer_options
    return db_question


